import {randomUUID} from 'node:crypto';
import WebSocket from 'ws';

export function openParaformer(url, headers, emit, Socket=WebSocket) {
  const socket=new Socket(url,{headers,handshakeTimeout:8000,maxPayload:256*1024});
  const taskId=randomUUID();
  let ready=false,ended=false,finishing=false;
  let sentence=0;
  const send=(action,payload)=>{
    if(socket.readyState===Socket.OPEN)socket.send(JSON.stringify({
      header:{action,task_id:taskId,streaming:'duplex'},payload
    }));
  };
  function terminate(type){
    if(ended)return;
    ended=true;
    emit({type});
    socket.close();
  }
  socket.on('open',()=>send('run-task',{
    task_group:'audio',task:'asr',function:'recognition',model:'paraformer-realtime-v2',input:{},
    parameters:{format:'pcm',sample_rate:16000,language_hints:['zh'],max_sentence_silence:1000,
      semantic_punctuation_enabled:false,heartbeat:true}
  }));
  socket.on('message',raw=>{
    if(ended)return;
    try{
      const {header,payload}=JSON.parse(raw.toString());
      if(header?.task_id!==taskId)return;
      switch(header.event){
        case 'task-started':
          if(!ready){ready=true;emit({type:'ready'});}
          break;
        case 'result-generated': {
          const result=payload?.output?.sentence;
          if(!result||result.heartbeat||!result.text?.trim())break;
          emit({type:result.sentence_end?'final':'partial',id:taskId+':'+sentence,text:result.text});
          if(result.sentence_end)sentence++;
          break;
        }
        case 'task-finished':terminate('finished');break;
        case 'task-failed':terminate('error');break;
      }
    }catch{terminate('error');}
  });
  socket.on('error',()=>terminate('error'));
  socket.on('close',()=>terminate('error'));
  return {
    append(audio){if(ready&&!finishing&&!ended&&socket.readyState===Socket.OPEN)socket.send(audio,{binary:true});},
    finish(){
      if(!ready){terminate('error');return;}
      if(finishing||ended)return;
      finishing=true;
      send('finish-task',{input:{}});
    },
    abort(){ended=true;socket.close();}
  };
}
