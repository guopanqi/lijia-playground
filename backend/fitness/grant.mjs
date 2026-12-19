import {createServer} from 'node:http';
import {createHash,timingSafeEqual} from 'node:crypto';

const origin='https://guopanqi.github.io';
const key=process.env.MOSS_API_KEY;
const allowed=Buffer.from(process.env.DEVICE_HASH||'','hex');
if(!key||allowed.length!==32)throw Error('Missing fitness service credentials');
const grants=[];
let busy=false;
createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Vary','Origin');
  const end=(code,body='')=>{res.statusCode=code;res.end(body);};
  if(req.url!=='/api/moss/grant'||req.headers.origin!==origin)return end(403);
  res.setHeader('Access-Control-Allow-Origin',origin);
  res.setHeader('Access-Control-Allow-Methods','POST');
  res.setHeader('Access-Control-Allow-Headers','Authorization');
  if(req.method==='OPTIONS')return end(204);
  if(req.method!=='POST')return end(405);
  const token=/^Bearer ([a-f0-9]{64})$/.exec(req.headers.authorization||'')?.[1];
  if(!token||!timingSafeEqual(allowed,createHash('sha256').update(token).digest()))return end(401,'请扫描私人二维码授权语音');
  const now=Date.now();
  while(grants.length&&now-grants[0]>3600000)grants.shift();
  if(busy||grants.length>=24||now-grants.at(-1)<3000)return end(429,'连接频繁，请稍后再试');
  busy=true;
  grants.push(now);
  try{
    const response=await fetch('https://api.mosi.cn/v1/realtime/rtc/grants',{
      method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
      body:JSON.stringify({model:'moss-live-1.1'}),signal:AbortSignal.timeout(12000)
    });
    if(!response.ok)return end(502,'暂时无法连接语音教练');
    const grant=await response.json();
    res.setHeader('Content-Type','application/json');
    end(200,JSON.stringify(grant));
  }catch{end(502,'语音授权超时');}
  finally{busy=false;}
}).listen(8137,'127.0.0.1');
