const api = location.hostname === 'guopanqi.github.io'
  ? 'https://playground-api.guopanqi.dynv6.net'
  : location.origin;

import {categoryFields,cardOperations} from './intake-contract.js';

export async function cloudIntakeAvailable(){
  try{
    const response=await fetch(api+'/api/intake/status',{cache:'no-store',signal:AbortSignal.timeout(3000)});
    return response.ok&&(await response.json()).available===true;
  }catch{return false;}
}
export async function interpretWithCloud(text,drafts,at,source,focusedDraftId){
  const focused=drafts.find(entry=>entry.id===focusedDraftId);
  const recent=focused?[...drafts.filter(entry=>entry!==focused).slice(-7),focused]:drafts.slice(-8);
  const context=recent.map(entry=>{
    const fields=entry.type==='动'?entry.movement??{}:entry;
    const selected=Object.fromEntries(Object.keys(categoryFields[entry.type]).filter(key=>fields[key]!=null).map(key=>[key,fields[key]]));
    return {id:entry.id,type:entry.type,title:entry.title,at:entry.at,description:entry.description?.slice(0,800),...selected};
  });
  const response=await fetch(api+'/api/intake',{
    method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(14000),
    body:JSON.stringify({text,drafts:context,at,focusedDraftId:focused?.id})
  });
  if(!response.ok)throw new Error('Cloud intake failed');
  return cardOperations((await response.json()).operations,drafts,text,at,()=>crypto.randomUUID(),source);
}

export async function summarizeWithCloud(payload){
  const response=await fetch(api+'/api/summary',{
    method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(16000),body:JSON.stringify(payload)
  });
  if(!response.ok)throw new Error('Cloud summary failed');
  return response.json();
}

export function openCloudVoice(handlers) {
  const context=new AudioContext();
  const resume=context.resume();
  resume.catch(()=>{});
  let socket,stream,processor,source,muted,timer;
  let done=false,stopping=false;
  function stopCapture(){
    stream?.getTracks().forEach(track=>track.stop());
    processor?.disconnect();
    source?.disconnect();
    muted?.disconnect();
    if(context.state!=='closed')void context.close().catch(()=>{});
  }
  function close(failed=false){
    if(done)return;
    done=true;
    clearTimeout(timer);
    stopCapture();
    socket?.close();
    if(failed)handlers.error();
    handlers.end();
  }
  function sendFinish(){
    stopCapture();
    if(socket?.readyState!==WebSocket.OPEN){close(true);return;}
    socket.send('finish');
  }
  async function start(){
    try{
      if(done)return;
      const microphone=navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true}});
      stream=await microphone;
      if(done){stopCapture();return;}
      await resume;
      await context.audioWorklet.addModule(new URL('./pcm-worklet.js',import.meta.url));
      if(done)return;
      const address=new URL('/api/intake/stream',api);
      address.protocol=address.protocol==='https:'?'wss:':'ws:';
      socket=new WebSocket(address);
      processor=new AudioWorkletNode(context,'ledger-pcm');
      source=context.createMediaStreamSource(stream);
      muted=context.createGain();
      muted.gain.value=0;
      processor.port.onmessage=({data})=>{
        if(data==='flushed'){sendFinish();return;}
        if(socket.readyState!==WebSocket.OPEN)return;
        if(socket.bufferedAmount>512*1024){close(true);return;}
        socket.send(data);
      };
      socket.onmessage=({data})=>{
        const message=JSON.parse(data);
        if(message.type==='ready'&&!stopping){
          source.connect(processor).connect(muted).connect(context.destination);
          handlers.start();
        }else if(message.type==='partial')handlers.partial(message);
        else if(message.type==='final')handlers.final(message);
        else if(message.type==='finished')close();
        else if(message.type==='error')close(true);
      };
      socket.onclose=()=>close(true);
      socket.onerror=()=>close(true);
    }catch{close(true);}
  }
  return {
    start,
    stop(){
      if(done||stopping)return;
      stopping=true;
      timer=setTimeout(()=>close(true),12000);
      if(processor&&socket?.readyState===WebSocket.OPEN)processor.port.postMessage('flush');
      else close();
    },
    abort(){close();}
  };
}

export async function interpretPhotoWithCloud(file,at){
  const bitmap=await createImageBitmap(file);
  const scale=Math.min(1,1024/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(bitmap.width*scale));
  canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  try {canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);}
  finally {bitmap.close();}
  const text='根据照片中可确认的信息创建草稿。';
  const response=await fetch(api+'/api/intake/photo',{
    method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(32000),
    body:JSON.stringify({text,drafts:[],at,image:canvas.toDataURL('image/jpeg',.82)})
  });
  if(!response.ok)throw new Error('Photo intake failed');
  return cardOperations((await response.json()).operations,[],'',at,()=>crypto.randomUUID(),'照片');
}
