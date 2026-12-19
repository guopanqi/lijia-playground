import {visible} from './retarget.js';
import {loadScore} from '../exercises/squat/motion.js';

// All thresholds here are tracking heuristics, not anatomical limits.
// Keep the observed side locked from standing through the end of each rep.
export function createObserver(score=loadScore('normal')){
  const target=score.steps.filter(s=>s.phase==='eccentric').reduce((sum,s)=>sum+s.seconds,0);
  let side,last,stand,rep,angle,count=0,summary=null;
  const depths=[];
  function reset(){side=last=stand=rep=angle=undefined;}
  function observe(p,stats,w,h,t){
    const state=hint=>({hint,count,summary});
    function lost(hint){
      if(last!=null&&t-last>250)reset();
      return state(hint);
    }
    if(last!=null&&(t<=last||t-last>250))reset();
    if(!p)return lost('请让肩、髋、膝和脚踝入镜');
    const length=(a,b)=>Math.hypot((a.x-b.x)*w,(a.y-b.y)*h);
    const candidates=[0,1].filter(i=>stats[i]&&visible(p[11+i])&&stats[i].thigh>20);
    const quality=i=>Math.min(...[11,23,25,27].map(k=>p[k+i].visibility));
    const i=side??candidates.sort((a,b)=>quality(b)-quality(a))[0];
    if(!candidates.includes(i))return lost('观察侧被遮挡，请保持侧身');
    const torso=length(p[11+i],p[23+i]);
    if(torso<h*.1||length(p[11],p[12])>torso*.53||length(p[23],p[24])>torso*.45)
      return lost('请侧身站立，让镜头对准身体侧面');
    side=i;
    const dt=last==null?100:t-last;
    last=t;
    angle=angle==null?stats[i].knee:angle+(stats[i].knee-angle)*(1-Math.exp(-dt/65));
    const hip=p[23+i].y*h;
    if(!stand?.ready){
      if(angle>24){stand=null;return state('请先自然站直');}
      stand??={time:t,hip,torso,angle};
      stand.ready=t-stand.time>=400;
      return state(stand.ready?'可以开始下蹲':'保持站立，正在校准');
    }
    const drop=(hip-stand.hip)/stand.torso;
    const flex=angle-stand.angle;
    if(!rep){
      if(flex<14||drop<.035)return state('已站稳，等待下蹲');
      rep={start:t,peak:angle,peakTime:t,drop,up:false};
    }
    if(t-rep.start>15000){reset();return state('动作中断，请重新站稳');}
    if(angle>rep.peak){rep.peak=angle;rep.peakTime=t;}
    rep.drop=Math.max(rep.drop,drop);
    if(angle<rep.peak-12)rep.up=true;
    if(flex>10||drop>.1)return state(rep.up?'起身中':'下蹲中');
    const done=rep;rep=null;
    if(done.peak-stand.angle<45||done.drop<.18||t-done.start<450)
      return state('幅度或时长不足，未计次');
    const down=(done.peakTime-done.start)/1000;
    const baseline=depths.length>=3?[...depths].sort((a,b)=>a-b)[1]:null;
    const flags=[];
    if(down<target*.6)flags.push('fast_descent');
    if(baseline!==null&&done.peak<baseline-15)flags.push('shallower_than_recent');
    depths.push(done.peak);if(depths.length>3)depths.shift();
    summary={exercise:'squat',rep:++count,side:i?'right':'left',
      peakKnee2dDeg:Math.round(done.peak),toPeakSec:+down.toFixed(2),
      cycleSec:+((t-done.start)/1000).toFixed(2),targetDescentSec:target,flags};
    return state('已完成');
  }
  return {observe,reset};
}
