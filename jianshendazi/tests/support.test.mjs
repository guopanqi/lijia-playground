import test from 'node:test';
import assert from 'node:assert/strict';
import {supportMotion} from '../js/exercises/support.js';
import {supportObserver} from '../js/perception/support-observer.js';
import {bodyState} from '../js/perception/motion-history.js';
import {SQUAT_SPEC} from '../js/exercises/squat/spec.js';
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-7,x+' != '+y);
function frame(id,p,t){
  const motion=supportMotion(id);
  const {left}=motion.sample(motion.defaultScore(),p).joints;
  const points=Array.from({length:33},()=>({x:0,y:0,visibility:0}));
  for(const [k,n] of Object.entries({shoulder:11,elbow:13,wrist:15,hip:23,knee:25,ankle:27})){
    points[n]={x:.5+left[k].z/2,y:.8-left[k].y,visibility:1};
  }
  return bodyState({id:t,t,width:1000,height:500,points});
}
for(const id of ['pushup','plank']){
  test(id+' 足尖固定、上肢骨长、身体轴线、动作循环',()=>{
    const m=supportMotion(id),s=m.validate(m.defaultScore());
    const rest=m.sample(s,0).joints.left;
    for(let i=0;i<=500;i++){
      const {left:l}=m.sample(s,i/500).joints;
      near(l.tip.distanceTo(rest.tip),0);
      near(l.wrist.distanceTo(rest.wrist),0);
      near(l.shoulder.distanceTo(l.elbow),SQUAT_SPEC.biomechanics.upperArm);
      near(l.elbow.distanceTo(l.wrist),SQUAT_SPEC.biomechanics.forearm);
      near(l.hip.y-l.ankle.y,(l.hip.z-l.ankle.z)*(l.shoulder.y-l.ankle.y)/(l.shoulder.z-l.ankle.z));
    }
    near(rest.shoulder.distanceTo(m.sample(s,1).joints.left.shoulder),0);
  });
}
test('支撑观察器区分动态与静态，遮挡不计时',()=>{
  const push=supportObserver('pushup'),hold=supportObserver('plank');
  let a,b;
  for(let t=0;t<=5000;t+=50){
    const f=frame('pushup',Math.max(0,t-600)/4400,t);
    a=push.observe(f);b=hold.observe(f);
  }
  assert.equal(a.count,1);assert.equal(b.total,0);
  for(let t=5500;t<=7500;t+=50){
    const f=frame('plank',0,t);
    a=push.observe(f);b=hold.observe(f);
  }
  assert.equal(a.count,1);assert.equal(b.total,1600);
  assert.equal(hold.observe(bodyState({id:42,t:9000})).total,1600);
});
for(const id of ['plank','pushup']){
  test(id+' 髋部偏移保留支撑点和骨长，兼容旧姿势',()=>{
    const motion=supportMotion(id),score=motion.defaultScore();
    const before=motion.sample(score,.5).joints.left;
    for(const p of Object.values(score.poses))delete p.hipOffset;
    near(motion.sample(motion.validate(score),.5).alignment.offset,0);
    for(const offset of [-10,-8,0,8,10]){
      for(const p of Object.values(score.poses))p.hipOffset=offset;
      for(let i=0;i<=40;i++){
        const frame=motion.sample(score,i/40),l=frame.joints.left;
        near(frame.alignment.offset,offset/100);
        for(const k of ['tip','wrist',...(id==='plank'?['elbow']:[])])near(l[k].distanceTo(before[k]),0);
        near(l.shoulder.distanceTo(l.elbow),SQUAT_SPEC.biomechanics.upperArm);
        near(l.elbow.distanceTo(l.wrist),SQUAT_SPEC.biomechanics.forearm);
      }
    }
  });
}
