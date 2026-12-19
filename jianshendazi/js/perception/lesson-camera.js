import {measure} from './retarget.js';
import {createObserver} from './squat-observer.js';
import {loadScore} from '../exercises/squat/motion.js';
import {bus} from '../core/bus.js';

export function lessonCamera(session){
  const video=document.querySelector('#cameraFeed');
  const panel=document.querySelector('#cameraPanel');
  const status=document.querySelector('#cameraHint');
  const button=document.querySelector('#cameraToggle');
  let current=null;
  function stop(){
    const s=current;
    current=null;
    if(s){
      clearTimeout(s.timeout);
      cancelAnimationFrame(s.raf);
      s.worker?.terminate();
      s.stream?.getTracks().forEach(track=>track.stop());
      video.srcObject=null;
    }
    panel.hidden=true;
    button.textContent='开相机';
    button.setAttribute('aria-pressed','false');
    if(session.w?.vision)session.setW({vision:false,cameraLoading:false});
  }
  function fail(s,why){
    if(current!==s)return;
    stop();
    if(session.w?.status==='active')session.pause();
    panel.hidden=false;
    status.textContent=why+'，可重试或关闭提示后按示范跟练';
  }
  function result(s,{points}){
    const w=session.w;
    const active=w?.status==='active';
    if(!active||s.phase!==w.status||s.set!==w.setIndex){
      s.observer.reset();
      s.phase=w?.status;s.set=w?.setIndex;
    }
    if(!active){
      status.textContent=w?.status==='paused'?'已暂停计次':points?'侧身站好，让肩、髋、膝和脚踝入镜':'请退后，让全身入镜';
      return;
    }
    if(s.at<s.since)return;
    const stats=points?measure(points,s.width,s.height):[null,null];
    const obs=s.observer.observe(points,stats,s.width,s.height,s.at);
    s.hint=obs.hint;
    if(obs.count>s.count){
      s.count=obs.count;
      s.last={...obs.summary,rep:w.rep+1,set:w.setIndex+1};
      s.until=s.at+2100;
      const flags=s.last.flags;
      s.feedback=flags.includes('fast_descent')?'下降稍快，下一次放慢':
        flags.includes('shallower_than_recent')?'这次幅度比前三次小':'完成第 '+s.last.rep+' 次';
      session.onRepComplete('camera');
    }
    if(current===s)status.textContent=s.at<s.until?s.feedback:s.hint;
  }
  async function tick(s,t){
    if(current!==s)return;
    s.raf=requestAnimationFrame(time=>tick(s,time));
    if(s.busy||video.readyState<2||s.videoTime===video.currentTime||t-s.at<60)return;
    s.busy=true;s.at=t;s.videoTime=video.currentTime;
    const scale=Math.min(1,720/Math.max(video.videoWidth,video.videoHeight));
    const width=Math.round(video.videoWidth*scale),height=Math.round(video.videoHeight*scale);
    const c=s.input;
    if(c.width!==width||c.height!==height){c.width=s.width=width;c.height=s.height=height;}
    try{
      c.getContext('2d').drawImage(video,0,0,width,height);
      const frame=await createImageBitmap(c);
      if(current!==s){frame.close();return;}
      s.worker.postMessage({frame,t},[frame]);
    }catch{fail(s,'画面读取失败');}
  }
  async function start(){
    const s=current={count:0,at:-100,since:0,input:document.createElement('canvas'),
      observer:createObserver(loadScore(session.w.tempo)),hint:'准备识别'};
    session.setW({vision:true,cameraLoading:true});
    button.textContent='关相机';button.setAttribute('aria-pressed','true');
    panel.hidden=false;status.textContent='允许使用前置摄像头，画面仅在手机处理';
    try{
      const stream=await navigator.mediaDevices.getUserMedia({
        audio:false,video:{facingMode:'user',width:{ideal:960},height:{ideal:720},frameRate:{ideal:24}}
      });
      if(current!==s){stream.getTracks().forEach(track=>track.stop());return;}
      s.stream=stream;video.srcObject=stream;
      stream.getVideoTracks()[0].onended=()=>fail(s,'摄像头已断开');
      await video.play();
      if(current!==s)return;
      status.textContent='正在加载本地识别模型…';
      s.worker=new Worker(new URL('../../preview/pose-worker.js',import.meta.url));
      s.timeout=setTimeout(()=>fail(s,'识别模型加载超时'),90000);
      s.worker.onerror=()=>fail(s,'此浏览器未能启动识别');
      s.worker.onmessage=({data})=>{
        if(current!==s)return;
        if(data.error)return fail(s,'识别模型不可用');
        if(data.ready){
          clearTimeout(s.timeout);session.setW({cameraLoading:false});
          s.raf=requestAnimationFrame(t=>tick(s,t));
          return;
        }
        s.busy=false;result(s,data);
      };
      s.worker.postMessage({requested:'full'});
    }catch(e){fail(s,e.name==='NotAllowedError'?'未获得摄像头权限':'无法打开相机');}
  }
  button.onclick=()=>current?stop():start();
  document.querySelector('#dismissCamera').onclick=stop;
  bus.on('workout.finished',stop);
  bus.on('workout.active',()=>{if(current){current.since=performance.now();current.observer.reset();}});
  bus.on('workout.paused',()=>current?.observer.reset());
  window.addEventListener('pagehide',stop);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&current){
      session.pause();stop();
      panel.hidden=false;status.textContent='相机已关闭，请重新开启后继续';
    }
  });
  return {start,stop,read:()=>current?{enabled:true,hint:current.hint,lastRep:current.last||null}:{enabled:false}};
}
