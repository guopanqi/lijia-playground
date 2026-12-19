// Observations use image coordinates, never the avatar's fitted bone lengths.
// IDs are stable within a capture session even as the replay buffer rolls.
import {visible} from './retarget.js';

export const channels={
  pelvis:{label:'骨盆',joint:'root',ids:[23,24],threshold:.065,verbs:['下降','上升'],unit:'height'},
  trunk:{label:'躯干',joint:'root',ids:[11,12,23,24],threshold:15,verbs:['更接近竖直','偏离竖直'],unit:'deg'},
};
for(const [i,side] of ['left','right'].entries()){
  const label=i?'右':'左';
  for(const [joint,name,ids] of [['knee','膝',[23,25,27]],['elbow','肘',[11,13,15]]]){
    channels[side+'.'+joint]={label:label+name,joint,side,ids:ids.map(k=>k+i),threshold:24,verbs:['伸展','弯曲'],unit:'deg'};
  }
  channels[side+'.wrist']={label:label+'腕',joint:'wrist',side,ids:[11+i,15+i],threshold:.12,verbs:['相对肩下降','相对肩抬高'],unit:'height'};
}

function projection(p,w,h,key,{ids,joint}){
  if(!p||!ids.every(k=>visible(p[k])))return null;
  const [a,b,c,d]=ids.map(k=>p[k]);
  if(key==='pelvis')return 1-(a.y+b.y)/2;
  if(joint==='wrist')return a.y-b.y;
  if(key==='trunk'){
    const dx=(a.x+b.x-c.x-d.x)*w/2,dy=(c.y+d.y-a.y-b.y)*h/2;
    return Math.hypot(dx,dy)<h*.1?null:Math.atan2(Math.abs(dx),dy)*180/Math.PI;
  }
  const x=(b.x-a.x)*w,y=(b.y-a.y)*h,u=(c.x-b.x)*w,v=(c.y-b.y)*h;
  if(Math.min(Math.hypot(x,y),Math.hypot(u,v))<h*.045)return null;
  return Math.atan2(Math.abs(x*v-y*u),x*u+y*v)*180/Math.PI;
}

export function bodyState({id,t,points,world,width,height}){
  const values={};
  for(const [key,ch] of Object.entries(channels)){
    const value=projection(points,width,height,key,ch);
    values[key]=Number.isFinite(value)?value:null;
  }
  return {id,t,points,world,width,height,values};
}

// Reject isolated spikes. Preserve the actual frame whose value is the median.
function segments(frames,key,ch){
  const result=[];
  let window=[],anchor,peak,dir=0;
  const {threshold}=ch;
  function emit(){
    if(!dir||peak.t-anchor.t<120)return;
    result.push({key,unit:ch.unit,from:anchor.values[key],to:peak.values[key],
      start:anchor.id,end:peak.id,startMs:anchor.t,endMs:peak.t});
  }
  function reset(){emit();window=[];anchor=peak=null;dir=0;}
  for(const f of frames){
    const prev=window.at(-1);
    if(prev&&(f.t-prev.t>220||f.t<=prev.t||prev.width!==f.width||prev.height!==f.height))reset();
    if(f.values[key]===null){reset();continue;}
    window.push(f);
    if(window.length<3)continue;
    const sorted=[...window].sort((a,b)=>a.values[key]-b.values[key]);
    const point=sorted[1];
    window.shift();
    if(!anchor){anchor=point;continue;}
    if(point.t<=anchor.t)continue;
    const delta=point.values[key]-anchor.values[key];
    if(!dir){
      if(Math.abs(delta)>=threshold){dir=Math.sign(delta);peak=point;}
      else if(Math.abs(delta)<threshold*.12)anchor=point;
      continue;
    }
    const gain=dir*(point.values[key]-peak.values[key]);
    if(gain>0)peak=point;
    else if(gain<=-threshold*.45||point.t-peak.t>420){
      emit();anchor=peak;const reverse=-dir;dir=0;
      if(gain<=-threshold){dir=reverse;peak=point;}
    }
  }
  emit();
  // Report stability only for this channel, never across missing observations.
  for(const event of result){
    const index=frames.findIndex(f=>f.id===event.end);
    let last=frames[index];
    for(let i=index+1;i<frames.length;i++){
      const f=frames[i];
      if(f.t<=last.t||f.t-last.t>220||f.width!==last.width||f.height!==last.height||
         f.values[key]===null||Math.abs(f.values[key]-event.to)>threshold*.22)break;
      last=f;
    }
    if(last.t-event.endMs>=500)event.holdMs=last.t-event.endMs;
  }
  return result;
}
export function getMotionHistory(frames,seconds=8){
  if(!frames.length)return [];
  const recent=frames.filter(f=>f.t>=frames.at(-1).t-seconds*1000);
  return Object.entries(channels).flatMap(([key,ch])=>segments(recent,key,ch))
    .sort((a,b)=>b.endMs-a.endMs);
}
export function describe(event){
  const ch=channels[event.key],diff=event.to-event.from;
  const magnitude=ch.unit==='deg'?Math.round(event.from)+'° → '+Math.round(event.to)+'°':
    '画面高度的 '+Math.round(Math.abs(diff)*100)+'%';
  return {title:ch.label+ch.verbs[Number(diff>0)],magnitude};
}
