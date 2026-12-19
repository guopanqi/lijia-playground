import {hipAlignment} from '../exercises/alignment.js';
import {visible} from './retarget.js';

// Screen-plane estimates. Do not infer ground pressure or injury risk.
function inspect(frame,i){
  const {points:p,width:w,height:h,values}=frame;
  const ids=[11,13,15,23,25,27].map(k=>k+i);
  const key=i?'right':'left';
  const bend=values[key+'.elbow'],knee=values[key+'.knee'];
  if(bend==null||knee==null||!ids.every(k=>visible(p?.[k])))return null;
  const [shoulder,elbow,wrist,hip,,ankle]=ids.map(k=>({x:p[k].x*w,y:p[k].y*h}));
  const dx=ankle.x-shoulder.x,dy=ankle.y-shoulder.y;
  if(Math.abs(dx)<w*.26||Math.abs(dy)>Math.abs(dx)*.53||knee>43)return null;
  const length=Math.hypot(dx,dy);
  const upper=elbow.y-shoulder.y;
  if(upper<.015*length||wrist.y-shoulder.y<.09*length)return null;
  const deviation=hipAlignment(...[shoulder,hip,ankle].map(({x,y})=>({x,y:-y}))).ratio;
  return {i,bend,deviation,reach:(wrist.y-shoulder.y)/length,
    forearm:Math.abs(elbow.y-wrist.y)/length,
    quality:Math.min(...ids.map(k=>p[k].visibility))};
}
export function supportObserver(exercise){
  const plank=exercise==='plank';
  let side,last,readyAt,base,down,peak,total=0,count=0,summary=null;
  function reset(){side=last=readyAt=base=down=peak=undefined;}
  function observe(frame){
    const {t}=frame;
    const result=hint=>({exercise,hint,count,total,summary});
    if(last!=null&&(t<=last||t-last>250))reset();
    const pose=side==null?[0,1].map(i=>inspect(frame,i)).filter(Boolean).sort((a,b)=>b.quality-a.quality)[0]:inspect(frame,side);
    if(!pose){
      if(last!=null&&t-last>250)reset();
      if(plank)reset();
      return result('请侧身入镜，让肩、肘、腕、髋和脚踝清晰可见');
    }
    const {i,bend,deviation,reach,forearm}=pose;
    const dt=last==null?0:t-last;
    side=i;last=t;
    if(plank){
      if(forearm>.08||bend<55||bend>125){reset();return result('等待前臂支撑');}
      if(Math.abs(deviation)>.075){
        reset();return result(deviation>0?'髋部高于肩踝连线，计时暂停':'髋部低于肩踝连线，计时暂停');
      }
      readyAt??=t;
      if(t-readyAt<400)return result('保持稳定，准备计时');
      total+=Math.min(dt,t-readyAt-400);
      summary={exercise,holdSec:+(total/1000).toFixed(1),hipOffsetRatio:+deviation.toFixed(3),frame:frame.id};
      return result('计时中');
    }
    if(!base){
      if(bend>36||forearm<.09){readyAt=undefined;return result('先伸臂撑稳');}
      readyAt??=t;
      if(t-readyAt>=300)base=reach;
      return result('准备下降');
    }
    if(!down){
      if(bend<45)return result('已撑起');
      down=t;peak={bend,id:frame.id,reach};
    }
    if(bend>peak.bend)peak={bend,id:frame.id,reach};
    if(t-down>12000){reset();return result('请重新撑稳');}
    if(bend>32||reach<base*.8)return result(bend<peak.bend-10?'推起中':'下降中');
    const complete=peak.bend>=70&&peak.reach<base*.85&&t-down>=350;
    down=undefined;
    if(!complete)return result('未观察到完整下降和推起');
    summary={exercise,rep:++count,peakElbow2dDeg:Math.round(peak.bend),frame:peak.id};
    return result('已完成');
  }
  return {observe,reset};
}
