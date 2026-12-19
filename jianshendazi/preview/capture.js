import {selectExercise} from '../js/exercises/catalog.js';
import {matMoves} from '../js/exercises/mat.js';
import {matObserver} from '../js/perception/mat-observer.js';
import {supportObserver} from '../js/perception/support-observer.js';
import {bodyState} from '../js/perception/motion-history.js';
import {observations,highlight} from './observations.js';
import {measure,fit,visible,links} from '../js/perception/retarget.js';
import {createObserver} from '../js/perception/squat-observer.js';
import {avatar} from './avatar.js';
const $=id=>document.getElementById(id);
const video=document.querySelector('video');
const raw=$('raw'),bones=$('bones'),plot=$('plot'),seek=$('seek');
const left='#009978',right='#5869d8';
let render;
try {render=avatar($('avatar'));render();}
catch {render=()=>{};$('avatar').textContent='3D 需要支持 WebGL 2 的浏览器';}
let session,history=[],cursor=-1,frozen=false,playTimer;
const analysis=observations(id=>{
  const index=history.findIndex(f=>f.state.id===id);
  if(index<0)return false;
  freeze(true);show(index);
  return true;
});
const message=s=>$('status').textContent=s;
const active=s=>s===session;
function skeleton(ctx,p){
  const {width:w,height:h}=ctx.canvas;
  const draw=(i,j)=>{
    const a=p[i],b=p[j],ok=visible(a)&&visible(b);
    ctx.strokeStyle=ok?(i%2?left:right):'#9aa9a5';
    ctx.setLineDash(ok?[]:[6,6]);
    ctx.beginPath();ctx.moveTo(a.x*w,a.y*h);ctx.lineTo(b.x*w,b.y*h);ctx.stroke();
  };
  ctx.lineWidth=Math.max(2,w/145);ctx.lineCap='round';
  for(const [i,j] of links)draw(i,j);
  ctx.setLineDash([]);ctx.lineWidth=1.8;
  for(const [i,a] of p.entries()){
    if(!visible(a))continue;
    ctx.fillStyle=i%2?left:right;ctx.strokeStyle='white';
    ctx.beginPath();ctx.arc(a.x*w,a.y*h,i<11?2:5,0,2*Math.PI);ctx.fill();ctx.stroke();
  }
}
function chart(){
  const ctx=plot.getContext('2d'),w=plot.width=plot.clientWidth*2,h=plot.height=192;
  ctx.scale(2,2);
  ctx.font='11px system-ui';ctx.fillStyle='#658479';ctx.strokeStyle='#e2ece6';
  for(const n of [0,60,120]){
    const y=86-n*.55;
    ctx.fillText(n+'°',0,y+3);ctx.beginPath();ctx.moveTo(33,y);ctx.lineTo(w/2,y);ctx.stroke();
  }
  if(!history.length)return;
  const x=f=>34+(w/2-38)*(1-(history.at(-1).t-f.t)/8000);
  [left,right].forEach((color,i)=>{
    let gap=true;ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();
    for(const f of history){
      const m=f.stats[i];
      if(!m){gap=true;continue;}
      ctx[gap?'moveTo':'lineTo'](x(f),86-m.knee*.55);gap=false;
    }
    ctx.stroke();
  });
  ctx.fillStyle='#345b51';ctx.fillRect(x(history[cursor]),0,1,92);
}
const exercise=$('exercise');
const requested=new URLSearchParams(location.search).get('exercise');
selectExercise(exercise,requested);
function observers(){
  return {mat:Object.fromEntries(Object.keys(matMoves).map(id=>[id,matObserver(id)])),squat:createObserver(),pushup:supportObserver('pushup'),plank:supportObserver('plank')};
}
function choose(){
  const plank=exercise.value==='plank';
  $('unit').textContent=plank?'累计支撑':'侧身计次';
  $('demo').href='squat-3d.html?exercise='+exercise.value;
  displayRep(history[cursor]?.observations[exercise.value]||{hint:plank?'侧身，前臂撑地':exercise.value==='pushup'?'侧身，先伸臂撑稳':'先侧身站稳，再开始下蹲',count:0});
}
exercise.onchange=choose;
choose();
function displayRep({hint,count,summary,cue,total=0}){
  $('hint').textContent=hint;
  $('reps').textContent=count+' 次';
  $('summary').textContent=summary?JSON.stringify(summary,null,2):'暂无完整动作';
  if(Object.hasOwn(matMoves,exercise.value)){
    $('hint').textContent=cue?hint:'侧身入镜，先保持起始姿势';
    $('feedback').textContent=cue||'完成伸展或抬起，再回到起点计一次。';
    return;
  }
  if(exercise.value==='plank'){
    $('reps').textContent=(total/1000).toFixed(1)+' 秒';
    $('feedback').textContent=hint==='计时中'&&summary?'髋部偏离肩踝连线约 '+Math.abs(summary.hipOffsetRatio*100).toFixed(1)+'%（相对肩踝距离）':'姿势稳定后自动计时，遮挡或中断时暂停。';
    return;
  }
  if(exercise.value==='pushup'){
    $('feedback').textContent=summary?'上次肘屈峰值 '+summary.peakElbow2dDeg+'°':'屈肘下降后重新撑起，完成一次计数。';
    return;
  }
  $('feedback').textContent='按标准节奏观察下降速度，完成三次后比较个人幅度。';
  if(!summary)return;
  const notes=summary.flags.map(k=>k==='fast_descent'?'下降较快，试着放慢':'这次膝屈幅度比前三次小');
  $('feedback').textContent='第 '+count+' 次 · 到达最大膝屈约 '+summary.toPeakSec+' 秒 · 膝屈峰值 '+summary.peakKnee2dDeg+'°　'+notes.join('，');
}
function show(i){
  const f=history[i];if(!f)return;
  cursor=i;
  const focus=analysis.focus(f.state,!!f.rig);
  displayRep(f.observations[exercise.value]);
  const source=!frozen&&session.img===f.img?session.input:f.img;
  for(const c of [raw,bones]){
    if(c.width!==source.width||c.height!==source.height){c.width=source.width;c.height=source.height;}
    else c.getContext('2d').clearRect(0,0,c.width,c.height);
    const ctx=c.getContext('2d');
    if(c===raw)ctx.drawImage(source,0,0);
    if(f.points&&(c===bones||$('overlay').checked))skeleton(ctx,f.points);
    if(focus&&f.points)highlight(ctx,f.points,focus);
  }
  $('empty').hidden=true;
  render(f.rig,focus);
  const count=f.points?.filter(visible).length||0;
  for (const [j,side] of ['left','right'].entries()){
    const leg=f.rig?.joints[side];
    const value=leg&&f.stats[j]?Math.round(leg.knee.clone().sub(leg.hip).angleTo(leg.ankle.clone().sub(leg.knee))*180/Math.PI)+'°':'—';
    $(side+'3d').textContent='3D 估计 '+value;
  }
  const full=f.rig&&[13,14,15,16,25,26,27,28].every(k=>visible(f.points[k]));
  $('count').textContent=count+' / 33 点可见';
  $('fit').textContent=!f.rig?'等待肩髋入镜':full?'骨架驱动':'部分关节估算';
  if(!frozen)message(!f.points?'未找到人体，请让全身进入画面。':!f.rig?'请让双肩和髋部清晰入镜。':full?'正在跟踪，试试抬手或深蹲。':'部分关节被遮挡，请检查手腕、膝盖和脚踝是否入镜。');
  ['l','r'].forEach((id,j)=>$(id).textContent=f.stats[j]?Math.round(f.stats[j].knee)+'°':'—');
  $('variation').textContent=f.variation;
  $('fps').textContent=f.fps;
  $('ms').textContent=Math.round(f.ms)+' ms';
  seek.max=history.length-1;seek.value=i;
  $('time').textContent=(f.t/1000).toFixed(2)+' s';
  chart();
}
function halt(){
  clearTimeout(playTimer);playTimer=0;$('play').textContent='慢放';
}
function freeze(yes){
  halt();frozen=yes;
  $('pause').textContent=yes?(video.ended?'重新分析':'继续'):'定格';
  if(yes){video.pause();message('已定格，可拖动时间轴或以半速回放。');}
  else {
    const s=session;
    analysis.release();
    if(video.ended){analysis.reset();history=[];cursor=-1;s.observers=observers();s.videoTime=-1;seek.disabled=true;$('pause').disabled=$('play').disabled=true;}
    else show(history.length-1);
    video.play().catch(e=>fail(s,e));
  }
}
$('pause').onclick=()=>{
  if(!frozen)analysis.update(history,true);
  freeze(!frozen);
};
seek.oninput=()=>{freeze(true);show(+seek.value);};
$('play').onclick=()=>{
  if(playTimer)return halt();
  freeze(true);$('play').textContent='暂停';
  if(cursor===history.length-1)show(0);
  function next(){
    if(cursor===history.length-1)return halt();
    playTimer=setTimeout(()=>{show(cursor+1);next();},2*(history[cursor+1].t-history[cursor].t));
  }
  next();
};
$('saveFrame').onclick=()=>{
  const range=analysis.selection();
  if(!range)return;
  const frames=history.filter(f=>f.state.id===range.start||f.state.id===range.end).map(f=>({
    ...f.state,avatar:f.rig?{joints:f.rig.joints,rotation:f.rig.rotation}:null,
  }));
  if(frames.length!==2)return;
  const payload={version:1,source:session.mode,units:{t:'ms',points:'normalized image',world:'hip-relative meters',avatar:'scene meters'},range,frames};
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));
  a.download='motion-'+range.key+'-'+range.end+'.json';
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
$('overlay').onchange=()=>show(cursor);
$('mirror').onchange=()=>document.body.classList.toggle('flip',$('mirror').checked);
$('mirror').onchange();
function clear(){
  const s=session;session=null;
  if(s){
    cancelAnimationFrame(s.raf);s.worker?.terminate();
    s.stream?.getTracks().forEach(track=>track.stop());
    if(s.url)URL.revokeObjectURL(s.url);
    video.pause();video.srcObject=null;video.removeAttribute('src');video.load();
  }
  for(const f of history)f.img.width=0;
  analysis.reset();halt();history=[];cursor=-1;frozen=false;
  for(const c of [raw,bones])c.width=c.width;
  $('empty').hidden=false;$('start').hidden=false;$('stop').hidden=true;
  $('pause').textContent='定格';seek.value=0;
  $('pause').disabled=$('play').disabled=seek.disabled=true;
  $('model').disabled=false;$('engine').textContent='';
  choose();
  $('resolution').textContent='';$('count').textContent='等待识别';$('fit').textContent='待机示范';
  for(const id of ['l','r','variation','fps','ms'])$(id).textContent='—';
  $('left3d').textContent=$('right3d').textContent='3D 估计 —';
  $('time').textContent='0.0 s';chart();render();
}
function fail(s,e){
  if(!s||!active(s))return;
  clear();
  const reason={NotAllowedError:'未获得摄像头权限。请在网页和系统设置中允许，或用 Chrome 打开此地址。',NotFoundError:'找不到摄像头，可选择本地视频。',NotReadableError:'无法读取摄像头，请检查是否被其他应用占用。'};
  message(reason[e.name]||'启动失败，'+e.message);
}
function accept(s,data){
  if(!active(s))return;
  s.busy=false;
  if(data.error)return fail(s,Error(data.error));
  if(data.ready){s.ready=true;return;}
  if(frozen)return;
  const {points,world,ms}=data,{img,t}=s;
  const state=bodyState({id:++s.frameId,t,points,world,width:s.input.width,height:s.input.height});
  const prev=history.at(-1),dt=prev?t-prev.t:100;
  const rig=fit(world,points,dt<400?prev?.rig:null,dt);
  const stats=points?measure(points,img.width,img.height):[null,null];
  while(history.length&&(t-history[0].t>8000||history.length>=245)){
    const old=history.shift().img;
    if(!s.spare)s.spare=old;
    else old.width=0;
  }
  const recent=history.filter(f=>t-f.t<=1000);
  const changes=stats.flatMap((m,i)=>{
    const samples=recent.map(f=>f.stats[i]?.thigh).filter(Boolean);
    if(!m||samples.length<3)return [];
    return [Math.abs(m.thigh*samples.length/samples.reduce((a,b)=>a+b)-1)];
  });
  const variation=changes.length?(100*Math.max(...changes)).toFixed(1)+'%':'—';
  const fps=recent.length?Math.round(1000*recent.length/(t-recent[0].t))+' fps':'—';
  const observations={
    squat:s.observers.squat.observe(points,stats,img.width,img.height,t),
    pushup:s.observers.pushup.observe(state),plank:s.observers.plank.observe(state)
  };
  for(const [id,observer] of Object.entries(s.observers.mat))observations[id]=observer.observe(state);
  history.push({state,t,img,points,ms,rig,stats,variation,fps,observations});
  analysis.update(history);
  $('pause').disabled=false;$('play').disabled=seek.disabled=history.length<2;
  show(history.length-1);
  if(video.ended&&s.url){analysis.update(history,true);freeze(true);}
}
async function tick(s,now){
  if(!active(s))return;
  s.raf=requestAnimationFrame(t=>tick(s,t));
  if(video.ended||frozen||s.busy||!s.ready||video.readyState<2||now-s.last<30||video.currentTime===s.videoTime)return;
  s.busy=true;s.last=now;s.videoTime=video.currentTime;
  const img=s.spare||document.createElement('canvas'),scale=Math.min(1,448/Math.max(video.videoWidth,video.videoHeight));
  s.spare=null;
  const width=Math.round(video.videoWidth*scale),height=Math.round(video.videoHeight*scale);
  if(img.width!==width||img.height!==height){img.width=width;img.height=height;}
  const input=s.input;
  const ratio=Math.min(1,1280/Math.max(video.videoWidth,video.videoHeight));
  const iw=Math.round(video.videoWidth*ratio),ih=Math.round(video.videoHeight*ratio);
  if(input.width!==iw||input.height!==ih){
    input.width=iw;input.height=ih;
    $('engine').textContent=s.mode+'　识别输入 '+iw+' × '+ih+'　·　回放使用缩小画面';
  }
  input.getContext('2d').drawImage(video,0,0,iw,ih);
  img.getContext('2d').drawImage(input,0,0,width,height);
  s.img=img;s.t=s.url?video.currentTime*1000:now-s.origin;
  try{
    const bitmap=await createImageBitmap(input);
    if(!active(s)){bitmap.close();return;}
    s.worker.postMessage({frame:bitmap,t:now},[bitmap]);
  }catch(e){fail(s,e);}
}
async function start(file){
  clear();
  const s=session={frameId:0,last:-100,input:document.createElement('canvas'),observers:observers()};
  $('model').disabled=true;
  $('start').hidden=true;$('stop').hidden=false;
  $('mirror').checked=!file;$('mirror').onchange();
  message(file?'正在读取本地视频…':'请允许使用摄像头，画面仅在本机处理。');
  try{
    if(file)video.src=s.url=URL.createObjectURL(file);
    else{
      if(!navigator.mediaDevices?.getUserMedia)throw Error('此网页环境未开放摄像头。请用 Chrome 打开本地地址。');
      const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:1920},height:{ideal:1080},frameRate:{ideal:30,max:30}},audio:false});
      if(!active(s)){stream.getTracks().forEach(t=>t.stop());return;}
      s.stream=video.srcObject=stream;
      stream.getVideoTracks()[0].onended=()=>fail(s,Error('摄像头已断开'));
    }
    await video.play();
    if(!active(s))return;
    if(file)video.pause();
    message('正在加载本机姿态模型…');
    $('resolution').textContent=video.videoWidth+' × '+video.videoHeight;
    s.worker=new Worker('./pose-worker.js');
    s.worker.onerror=e=>fail(s,Error(e.message||'无法加载姿态模型'));
    s.worker.onmessage=({data})=>{
      if(!active(s))return;
      if(data.ready){
        s.mode=data.name.toUpperCase()+' · '+data.delegate+(data.name!==$('model').value?'（已回退）':'');
        s.origin=performance.now();
        if(file)video.play().catch(e=>fail(s,e));
        s.raf=requestAnimationFrame(t=>tick(s,t));
      }
      accept(s,data);
    };
    s.worker.postMessage({requested:$('model').value});
  }catch(e){fail(s,e);}
}
video.onended=()=>{if(session?.url&&!session.busy&&history.length){analysis.update(history,true);freeze(true);}};
$('start').onclick=()=>start();
$('file').onchange=e=>{const file=e.target.files[0];if(file)start(file);e.target.value='';};
$('stop').onclick=()=>{clear();message('已关闭，回放已清空。');};
window.addEventListener('pagehide',clear);
window.addEventListener('resize',chart);
chart();
