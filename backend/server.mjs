import {createServer} from 'node:http';
import {WebSocket,WebSocketServer} from 'ws';
import {tongueHandler} from './tongue.mjs';
import {intakeInput} from './intake/intake-request.js';
import {summaryInput} from './intake/summary.js';
import {cardOperations} from '../health-bank/intake-contract.js';

export function createPlaygroundServer({provider,env=process.env}={}) {
  const origins = new Set((env.ALLOWED_ORIGINS || 'https://guopanqi.github.io,https://qixue.guopanqi.dynv6.net').split(',').map(v=>v.trim()).filter(Boolean));
  const allowed = req => origins.has(req.headers.origin);
  const tongue = tongueHandler(env);
  const webSockets=new WebSocketServer({noServer:true,maxPayload:64*1024});
  const server=createServer({requestTimeout:15000},async(req,res)=>{
    const path = req.url.split('?', 1)[0];
    function send(status, data) {
      res.setHeader('Cache-Control', 'no-store');
      if (data !== undefined) res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.writeHead(status).end(JSON.stringify(data));
    }

    if (req.method === 'GET' && path === '/healthz') {
      const ready = Boolean(env.DASHSCOPE_API_KEY);
      return send(ready ? 200 : 503, { ok: ready });
    }

    if (!['/api/tongue','/api/intake','/api/intake/photo','/api/intake/status','/api/summary'].includes(path))
      return send(404,{error:'Not found'});
    res.setHeader('Vary','Origin');
    if (req.headers.origin) {
      if (!allowed(req)) return send(403,{error:'Origin rejected'});
      res.setHeader('Access-Control-Allow-Origin',req.headers.origin);
    }
    if (req.method==='OPTIONS') {
      res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers','Content-Type');
      return send(204);
    }
    if(path==='/api/tongue')return tongue(req,res,send);
    if(req.method==='GET'&&path==='/api/intake/status')return send(200,{available:Boolean(provider)});
    if(req.method==='POST'&&(path==='/api/intake'||path==='/api/intake/photo')){
      const photo=path.endsWith('/photo');
      if(!allowed(req))return send(403,{error:'Origin rejected'});
      if(req.headers['content-type']?.split(';')[0]!=='application/json')return send(415,{error:'Expected JSON'});
      if(!provider)return send(503,{error:'Provider is not configured'});
      let input;
      try{input=await intakeInput(req,photo);}
      catch{return send(400,{error:'Invalid intake input'});}
      try{
        const operations=await provider.interpret(input);
        cardOperations(operations,input.drafts,input.text,input.at,()=> 'validation-id',photo?'照片':'语音');
        return send(200,{operations});
      }catch{return send(502,{error:'Card interpretation failed'});}
    }
    if(req.method==='POST'&&path==='/api/summary'){
      if(!allowed(req))return send(403,{error:'Origin rejected'});
      if(req.headers['content-type']?.split(';')[0]!=='application/json')return send(415,{error:'Expected JSON'});
      if(!provider?.summarize)return send(503,{error:'Provider is not configured'});
      let input;
      try{input=await summaryInput(req);}
      catch{return send(400,{error:'Invalid summary input'});}
      try{return send(200,await provider.summarize(input));}
      catch{return send(502,{error:'Summary failed'});}
    }
    return send(405,{error:'Method not allowed'});
  });
  server.on('upgrade',(req,socket,head)=>{
    try{
      if(webSockets.clients.size>=4||!provider||req.url!=='/api/intake/stream'||!allowed(req)){socket.destroy();return;}
    }catch{socket.destroy();return;}
    webSockets.handleUpgrade(req,socket,head,client=>webSockets.emit('connection',client));
  });
  webSockets.on('connection',client=>{
    const limit=setTimeout(()=>client.terminate(),120000);
    client.once('close',()=>clearTimeout(limit));
    let ready=false,finishing=false;
    let timeout;
    let upstream;
    const emit=message=>{
      if(client.readyState!==WebSocket.OPEN)return;
      if(message.type==='ready'){ready=true;clearTimeout(timeout);}
      client.send(JSON.stringify(message));
      if(message.type==='error'||message.type==='finished')client.close();
    };
    const deadline=()=>setTimeout(()=>emit({type:'error'}),10000);
    try{upstream=provider.transcribe(emit);}
    catch{emit({type:'error'});return;}
    if(!ready)timeout=deadline();
    client.on('message',(data,binary)=>{
      if(binary){if(ready&&!finishing&&data.length%2===0)upstream.append(data);return;}
      if(data.toString()==='finish'&&!finishing){
        finishing=true;
        clearTimeout(timeout);
        timeout=deadline();
        upstream.finish();
      }
    });
    client.on('close',()=>{clearTimeout(timeout);upstream.abort();});
    client.on('error',()=>client.close());
  });
  return server;
}
