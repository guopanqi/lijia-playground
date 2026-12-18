import { once } from 'node:events';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import WebSocket, { WebSocketServer } from 'ws';
import {createPlaygroundServer} from '../server.mjs';
import {createQwenProvider} from '../intake/qwen.js';
import {cardOperations} from '../../health-bank/intake-contract.js';
import {createIntakeQueue} from '../../health-bank/intake-queue.js';

const at='2026-11-26T10:30:00+08:00';
const runFields={title:'跑步',description:'刚才跑了一公里'};
const opening={action:'create',targetId:'',category:'动',fields:runFields};
const correction={action:'update',targetId:'a',category:'动',fields:{minutes:6}};
const clientResponse=operations=>new Response(JSON.stringify({choices:[{message:{content:JSON.stringify({operations})}}]}));

test('成卡请求使用短上下文和 Schema，并校验卡片字段与目标',async t=>{
  let next=[opening];
  const provider=createQwenProvider({key:'test-only',fetchImpl:async(url,request)=>{
    assert.match(url,/dashscope\.aliyuncs\.com/);
    const body=JSON.parse(request.body);
    assert.equal(body.model,'qwen3.7-flash');
    assert.equal(body.enable_thinking,false);
    assert.equal(body.response_format.type,'json_schema');
    assert.equal(request.headers.Authorization,'Bearer test-only');
    return clientResponse(next);
  }});
  const server=createPlaygroundServer({provider});
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>server.close());
  const address='http://127.0.0.1:'+server.address().port;
  const request=(drafts=[],origin='https://guopanqi.github.io')=>fetch(address+'/api/intake',{
    method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},
    body:JSON.stringify({text:'刚才跑了一公里',drafts,at})
  });
  let response=await request();
  assert.equal(response.status,200);
  const first=cardOperations((await response.json()).operations,[],'刚才跑了一公里',at,()=> 'a')[0].entry;
  assert.deepEqual(first.movement,{});
  next=[correction];
  response=await request([first]);
  assert.equal(response.status,200);
  const change=cardOperations((await response.json()).operations,[first],'六分钟吧',at,()=> 'b')[0];
  assert.equal(change.id,first.id);
  assert.deepEqual(change.fields.movement,{minutes:6});
  assert.equal((await request()).status,502);
  assert.equal((await request([],'http://example.com')).status,403);
  next=[{...opening,fields:{severity:3}}];
  assert.equal((await request()).status,502);
});

test('实时识别向浏览器返回临时文字，并在结束后交付最后一句',async t=>{
  const upstream=new WebSocketServer({host:'127.0.0.1',port:0});
  await once(upstream,'listening');
  t.after(()=>upstream.close());
  let audioReceived=false;
  upstream.on('connection',(socket,req)=>{
    assert.equal(req.headers.authorization,'Bearer test-only');
    socket.on('message',data=>{
      const event=JSON.parse(data.toString());
      const send=payload=>socket.send(JSON.stringify(payload));
      if(event.type==='session.update'){
        assert.equal(event.session.sample_rate,16000);
        assert.equal(event.session.turn_detection.type,'server_vad');
        send({type:'session.updated'});
      }else if(event.type==='input_audio_buffer.append'){
        audioReceived=Buffer.from(event.audio,'base64').equals(Buffer.from([0,1,0,2]));
        send({type:'conversation.item.input_audio_transcription.text',item_id:'tail',text:'六',stash:'分钟'});
      }else if(event.type==='session.finish'){
        assert.ok(audioReceived);
        send({type:'conversation.item.input_audio_transcription.completed',item_id:'tail',transcript:'六分钟'});
        send({type:'session.finished'});
      }
    });
  });
  const provider=createQwenProvider({key:'test-only',asrUrl:'ws://127.0.0.1:'+upstream.address().port});
  const server=createPlaygroundServer({provider});
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>server.close());
  const host='127.0.0.1:'+server.address().port;
  const client=new WebSocket('ws://'+host+'/api/intake/stream',{origin:'https://guopanqi.github.io'});
  t.after(()=>client.terminate());
  const events=[];
  client.on('message',data=>{
    const event=JSON.parse(data.toString());
    events.push(event);
    if(event.type==='ready')client.send(Buffer.from([0,1,0,2]));
    if(event.type==='partial')client.send('finish');
  });
  await once(client,'close');
  assert.deepEqual(events,[
    {type:'ready'},
    {type:'partial',id:'tail',text:'六分钟'},
    {type:'final',id:'tail',text:'六分钟'},
    {type:'finished'}
  ]);
});

test('语段依次应用；退出后的迟到响应不会修改新会话',async()=>{
  const queue=createIntakeQueue();
  const applied=[];
  void queue.enqueue(async()=> '跑步',value=>applied.push(value));
  void queue.enqueue(async()=>applied.at(-1)+' 6 分钟',value=>applied.push(value));
  await queue.drain();
  assert.deepEqual(applied,['跑步','跑步 6 分钟']);
  let release;
  const deferred=new Promise(resolve=>{release=resolve;});
  const old=queue.enqueue(()=>deferred,value=>applied.push(value));
  await Promise.resolve();
  queue.reset();
  release('旧会话');
  await old;
  assert.equal(applied.length,2);
});

test('成卡缺少标题和起床字段时，用明确原话补齐',async()=>{
  const {estimatedBedtime}=await import('../../health-bank/record-copy.js');
  const [lunch]=cardOperations([{action:'create',category:'食',targetId:'',fields:{title:'食记录',tags:['清淡均衡']}}],
    [],'今天中午吃一顿牛肉炖番茄',at,()=> 'food');
  assert.equal(lunch.entry.title,'午餐 · 牛肉炖番茄');
  assert.deepEqual(lunch.entry.tags,[]);
  const draft={id:'sleep',type:'睡',at,sleepMinutes:420,description:'昨晚睡了七小时'};
  const [wake]=cardOperations([{action:'update',category:'睡',targetId:'sleep',fields:{at:'2026-11-26T07:30:00+08:00'}}],
    [draft],'我是7:30醒的',at,()=> 'unused');
  assert.equal(wake.fields.end,'07:30');
  assert.match(wake.fields.description,/7:30/);
  assert.equal(estimatedBedtime({...draft,...wake.fields}),'00:30');
  assert.equal(wake.fields.start,undefined);
});

test('语音可删除指定草稿，删除必须匹配类别和会话中的 ID',()=>{
  const run=cardOperations([opening],[],'今天跑了一公里',at,()=> 'a')[0].entry;
  const remove={action:'delete',targetId:'a',category:'动',fields:{}};
  assert.deepEqual(cardOperations([remove],[run],'不对，今天没有跑步。',at,()=> 'b'),[{kind:'delete',id:'a'}]);
  assert.throws(()=>cardOperations([remove],[],'不对，今天没有跑步。',at,()=> 'b'));
  assert.throws(()=>cardOperations([correction,remove],[run],'不对，今天没有跑步。',at,()=> 'b'));
  assert.throws(()=>cardOperations([{...remove,fields:{minutes:0}}],[run],'不对，今天没有跑步。',at,()=> 'b'));
});

test('停顿后的菜名更新同一餐，保留具体标题、原餐次和时间',async()=>{
  const provider=createQwenProvider({key:'test-only',fetchImpl:async()=>{throw new Error('简单补菜应在本地完成');}});
  let drafts=[];
  const phrases=['今天午餐吃了一个，一条鱼。','一个炒豆芽。','还有一个土豆丝。','吃了一个青菜。'];
  for(const [index,phrase] of phrases.entries()){
    const timestamp=new Date(+new Date(at)+1000*index).toISOString();
    const operations=await provider.interpret({text:phrase,drafts,at:timestamp});
    const [change]=cardOperations(operations,drafts,phrase,timestamp,()=> 'lunch');
    if(index===0)drafts.push(change.entry);
    else{
      assert.equal(change.kind,'update');
      assert.equal(change.id,'lunch');
      drafts[0]={...drafts[0],...change.fields};
    }
  }
  assert.equal(drafts[0].title,'午餐 · 鱼、炒豆芽、土豆丝、青菜');
  assert.equal(drafts[0].description,'一条鱼、炒豆芽、土豆丝、青菜');
  assert.equal(drafts[0].meal,'午');
  assert.equal(drafts[0].at,new Date(at).toISOString());
  assert.deepEqual(drafts[0].tags,[]);
  const [dinner]=await provider.interpret({text:'晚餐吃了豆腐。',drafts,at});
  assert.equal(dinner.action,'create');
  assert.equal(dinner.fields.meal,'晚');
});

test('今日小结请求校验输入并返回五维文字',async t=>{
  const dims=Object.fromEntries(['睡','食','动','情','便'].map(k=>[k,{fact:k+'状况',advice:k+'建议'}]));
  const provider=createQwenProvider({key:'test-only',fetchImpl:async(url,request)=>{
    const body=JSON.parse(request.body);
    assert.equal(body.response_format.json_schema.name,'daily_summary');
    return new Response(JSON.stringify({choices:[{message:{content:JSON.stringify({headline:'今天慢一点',saved:'顺畅',spent:'晚睡',dims})}}]}));
  }});
  const server=createPlaygroundServer({provider});
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>server.close());
  const address='http://127.0.0.1:'+server.address().port+'/api/summary';
  const payload={day:'2026-12-18',score:70,state:'饱满',dims:['睡','食','动','情','便'].map(type=>({type,status:'even',total:0,records:[]}))};
  const post=(body,origin='https://guopanqi.github.io')=>fetch(address,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(body)});
  let response=await post(payload);
  assert.equal(response.status,200);
  assert.equal((await response.json()).dims.睡.advice,'睡建议');
  assert.equal((await post(payload,'https://evil.example')).status,403);
  assert.equal((await post({...payload,dims:[]})).status,400);
});
