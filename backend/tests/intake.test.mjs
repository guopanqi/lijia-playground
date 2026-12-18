import {test} from 'node:test';
import assert from 'node:assert/strict';
import {interpretIntake} from '../../health-bank/intake.js';
import {contributions,dayOf,settle,reminder} from '../../health-bank/rules.js';

const at='2026-11-26T08:20:00+08:00';
const today='2026-11-26';
let serial=0;
const interpret=(text,drafts=[])=>interpretIntake(text,drafts,'语音',at,()=>String(++serial));

test('距离、补充时长、改活动与新日照分别处理',()=>{
  const draft=interpret('刚才跑了一公里')[0].entry;
  assert.equal(draft.original,'刚才跑了一公里');
  assert.equal(draft.title,'跑步');
  assert.equal(draft.description,'刚才跑了一公里');
  assert.equal(draft.movement.minutes,undefined);
  const [duration]=interpret('六分钟吧',[draft]);
  assert.equal(duration.id,draft.id);
  const [activity,sunlight]=interpret('其实是走的，还晒了二十分钟太阳',[{...draft,...duration.fields}]);
  assert.equal(activity.id,draft.id);
  assert.match(activity.fields.description,/一公里/);
  assert.equal('distanceMeters' in activity.fields.movement,false);
  assert.equal(activity.fields.movement.minutes,6);
  assert.equal(activity.fields.title,'步行');
  assert.deepEqual(contributions({...draft,...activity.fields}),[]);
  assert.equal(sunlight.entry.title,'晒太阳');
  assert.equal(sunlight.entry.movement.minutes,20);
  assert.deepEqual(contributions(sunlight.entry),[]);
});

test('一句话内的补充也能引用刚生成的卡',()=>{
  const [first,update]=interpret('刚才跑了一公里。六分钟吧');
  assert.equal(update.kind,'update');
  assert.equal(first.entry.id,update.id);
});

test('缺失强度或时长不扣分；旧运动流水按原始分累计',()=>{
  const legacy={id:'old',type:'动',tags:['中等强度'],amount:100,at};
  const activity=interpret('跑步一公里')[0].entry;
  assert.deepEqual(contributions(activity),[]);
  const snapshot=settle([legacy,activity],today).get(today);
  assert.equal(snapshot.score,65);
  assert.equal(snapshot.dimensions.动,5);
  assert.equal(snapshot.lines.length,2);
  assert.equal(dayOf('2026-11-26T03:59:00+08:00'),'2026-11-25');
  assert.equal(dayOf('2026-11-26T04:00:00+08:00'),today);
});

test('食、睡、情、便可辨认，未知情绪强度不计分',()=>{
  for(const [utterance,type] of [['午餐吃了牛肉面','食'],['昨晚 23:00 睡，07:00 起','睡'],['今天生气','情'],['今天排便很顺','便']]){
    assert.equal(interpret(utterance)[0].entry.type,type);
  }
  assert.deepEqual(contributions(interpret('今天生气')[0].entry),[]);
});


test('同样时长与强度得到同样的分数，活动标题和描述不参与计分',()=>{
  const run=interpret('中等强度跑步二十分钟')[0].entry;
  const sun=interpret('中等强度晒太阳二十分钟')[0].entry;
  const steps=interpret('今天走了7000步')[0].entry;
  assert.deepEqual(run.movement,sun.movement);
  assert.deepEqual(contributions(run),[['中等强度',1]]);
  assert.deepEqual(contributions(sun),contributions(run));
  assert.equal(steps.description,'今天走了7000步');
  assert.deepEqual(contributions(steps),[]);
});

test('睡眠只用已知信息，实睡时长覆盖起止时间差',()=>{
  const a=interpret('昨晚十一点睡，今天七点起，中间醒过一会儿')[0].entry;
  assert.equal(a.start,'23:00');
  assert.equal(a.end,'07:00');
  assert.equal(a.sleepMinutes,undefined);
  const b=interpret('昨晚十二点睡，八点起，实际睡了六小时')[0].entry;
  assert.equal(b.start,'00:00');
  assert.equal(b.sleepMinutes,360);
  assert.deepEqual(contributions(b),[['凌晨入睡',-1.5]]);
  const c=interpret('今天睡了七小时')[0].entry;
  assert.deepEqual(contributions(c),[['睡足 7–8.5 小时',2]]);
});

test('补录午餐不会算夜宵；明确的夜间时间可以计分',()=>{
  const late='2026-11-26T23:00:00+08:00';
  const meal=interpretIntake('午饭吃了牛肉面，有点油，还喝了杯甜奶茶',[],'文字',late,()=> 'lunch')[0].entry;
  assert.equal(meal.title,'午餐 · 牛肉面');
  assert.deepEqual(meal.tags,['油重','甜饮']);
  assert.deepEqual(contributions(meal),[['油重／甜饮',-1]]);
  const snack=interpretIntake('晚上十点吃了半碗粥',[],'文字',late,()=> 'snack')[0].entry;
  assert.equal(snack.at,'2026-11-26T14:00:00.000Z');
  assert.deepEqual(contributions(snack),[['夜宵',-1.5]]);
});

test('感受只按倾向与程度计分，生活细节保留在描述',()=>{
  const relaxed=interpret('饭后散步，感觉很放松')[0].entry;
  assert.equal(relaxed.feeling,'positive');
  assert.match(relaxed.description,/散步/);
  assert.deepEqual(contributions(relaxed),[['开心／放松',1]]);
  const upset=interpret('开会被打断了，有点生气')[0].entry;
  assert.equal(upset.feeling,'negative');
  assert.equal(upset.severity,1);
  assert.deepEqual(contributions(upset),[['负面感受',-1]]);
});

test('排便状态和异常信号独立，持续天数只触发提醒',()=>{
  const a=interpret('早上排便挺顺，就是比平时晚一点')[0].entry;
  assert.equal(a.bowelStatus,'顺畅');
  const b=interpret('今天还是腹泻，已经第四天了，还有便血')[0].entry;
  assert.equal(b.bowelStatus,'腹泻');
  assert.equal(b.symptomDays,4);
  assert.equal(b.bloodPresent,true);
  assert.deepEqual(contributions(b),[['腹泻',-1.5]]);
  assert.equal(reminder([{...b,bloodPresent:false}],today),true);
  assert.equal(reminder([{...b,symptomDays:1}],today),true);
  assert.equal(reminder([{...b,symptomDays:1,bloodPresent:false}],today),false);
});


test('当天负面流水完整累计，气血总值仍限制在零到一百',()=>{
  const entries=Array.from({length:25},(_,i)=>({id:String(i),type:'情',at,tags:[],feeling:'negative',severity:3}));
  const snapshot=settle(entries,today).get(today);
  assert.equal(snapshot.net,-75);
  assert.equal(snapshot.dimensions.情,-75);
  assert.equal(snapshot.score,0);
  assert.equal(snapshot.lines.length,25);
});

test('整件事被否认时移除对应草稿，保留其他活动和其他日期的草稿',()=>{
  const run=interpret('今天只跑了一公里')[0].entry;
  const yesterday={...run,id:'yesterday',at:'2026-11-25T08:20:00+08:00'};
  const walk=interpret('今天散步了20分钟')[0].entry;
  assert.deepEqual(interpret('不对，今天没有跑步。',[run,yesterday,walk]),[{kind:'delete',id:run.id}]);
  assert.deepEqual(interpret('不对，今天没有跑步。',[yesterday,walk]),[]);
  assert.deepEqual(interpret('今天跑了一公里。不对，今天没有跑步。'),[]);
  assert.equal(interpret('其实是跑了六分钟',[run])[0].kind,'update');
  assert.equal(interpret('今天没有排便')[0].entry.bowelStatus,'未排便');
});

test('本地兜底把单独说出的青菜补进上一张午餐卡',()=>{
  const lunch={id:'lunch',type:'食',at,meal:'午',title:'午餐 · 一条鱼、土豆丝',description:'一条鱼、土豆丝。'};
  const [change]=interpret('吃了一个青菜。',[lunch]);
  assert.equal(change.kind,'update');
  assert.equal(change.id,'lunch');
  assert.equal(change.fields.title,'午餐 · 鱼、土豆丝、青菜');
  assert.equal(change.fields.description,'一条鱼、土豆丝、青菜');
  assert.equal(interpret('吃了一个青菜。',[])[0].kind,'create');
  assert.equal(interpret('晚餐吃了一个青菜。',[lunch])[0].kind,'create');
});
