import {visible} from './retarget.js';

// Side-view, torso-normalized projections. Measure cycles, not muscle effort.
const profiles={
  bridge:{low:.15,high:.37,cue:'仰卧屈膝，抬髋再放下',active:'抬髋'},
  proneY:{low:-.025,high:.10,cue:'俯卧，双臂呈 Y 字抬起再放下',active:'抬臂'},
  birdDog:{low:.27,high:.76,cue:'四点支撑，对侧手脚伸展再收回',active:'对侧伸展'},
  deadBug:{low:.27,high:.76,cue:'仰卧，对侧手脚伸展再收回',active:'对侧伸展'}
};
function signal({points:p,width:w,height:h},id){
  if(!p)return null;
  const alternate=id==='birdDog'||id==='deadBug';
  const tracks=[];
  for(const i of [0,1]){
    const ids=[11+i,23+i];
    if(id==='bridge')ids.push(25+i,27+i);
    else if(id==='proneY')ids.push(15+i,16-i);
    else ids.push(15+i,28-i,24-i);
    if(!ids.every(k=>visible(p[k])))continue;
    const [s,hip,a,b,opposite]=ids.map(k=>({x:p[k].x*w,y:p[k].y*h}));
    const dx=s.x-hip.x,dy=s.y-hip.y,len=Math.hypot(dx,dy);
    if(Math.abs(dx)<w*.085||Math.abs(dx)<Math.abs(dy))continue;
    const dir=Math.sign(dx);
    let value;
    if(id==='bridge'){
      if(a.y>=b.y-.35*len||(hip.x-b.x)*dir<.48*len)continue;
      value=dy/len;
    }else if(id==='proneY'){
      if(Math.min((a.x-s.x)*dir,(b.x-s.x)*dir)<.15*len)continue;
      value=(s.y-Math.max(a.y,b.y))/len;
    }else{
      const arm=(a.x-s.x)*dir/len,leg=(opposite.x-b.x)*dir/len;
      if(id==='birdDog'&&a.y<s.y-.55*len)continue;
      if(id==='deadBug'&&a.y>s.y+.2*len)continue;
      value=Math.min(arm,leg);
    }
    tracks.push({value,i,quality:Math.min(...ids.map(k=>p[k].visibility))});
  }
  if(alternate&&tracks.length!==2)return null;
  return tracks.sort((a,b)=>alternate?b.value-a.value:b.quality-a.quality)[0];
}
export function matObserver(id){
  const {low,high,cue,active}=profiles[id];
  let last,ready=false,base,peak,count=0,summary=null;
  return {observe(frame){
    const {t}=frame;
    const result=hint=>({count,summary,hint,cue});
    const reading=signal(frame,id);
    if(!reading||t-last>250||t<=last){ready=false;base=peak=null;}
    last=t;
    if(!reading)return result('请侧身入镜，保持四肢可见');
    const {value,i}=reading;
    if(!ready){
      if(value>low){base=null;return result('先回到起始姿势');}
      base??=t;
      ready=t-base>=200;
      return result('准备');
    }
    if(!peak&&value>=high)peak={t,i,value,frame:frame.id};
    if(!peak)return result('等待动作');
    if(value>peak.value)Object.assign(peak,{value,frame:frame.id});
    if(t-peak.t>15000){ready=false;base=peak=null;return result('请重新准备');}
    if(value>low)return result(active);
    if(t-peak.t>=200)summary={exercise:id,rep:++count,frame:peak.frame,
      ...(['birdDog','deadBug'].includes(id)?{arm:peak.i?'right':'left'}:{})};
    peak=null;
    return result('已回位');
  }};
}
