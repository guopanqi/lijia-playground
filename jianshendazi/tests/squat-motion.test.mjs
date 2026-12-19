import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultScore, validate, validateCourse, sample, duration } from '../js/exercises/squat/motion.js';
import { SQUAT_SPEC } from '../js/exercises/squat/spec.js';

const rig = SQUAT_SPEC.biomechanics;
const near = (a,b) => assert.ok(Math.abs(a-b)<1e-9, a+' ≠ '+b);
for(const tempo of Object.keys(SQUAT_SPEC.tempoPresets)) {
  test(tempo+' · 固定足端、刚性骨长、左右对称与连续循环',()=>{
    const score=validate(defaultScore(tempo));
    const first=sample(score,0);
    let prev=first;
    for(let i=0;i<=1000;i++) {
      const f=sample(score,i/1000);
      const {left:l,right:r}=f.joints;
      for(const k in l) {
        near(l[k].x,-r[k].x);near(l[k].y,r[k].y);near(l[k].z,r[k].z);
      }
      for(const k of ['heel','tip','ankle']) near(l[k].distanceTo(first.joints.left[k]),0);
      near(l.heel.y,0);near(l.tip.y,0);
      near(l.ankle.distanceTo(l.knee),rig.shin);
      near(l.knee.distanceTo(l.hip),rig.thigh);
      near(l.shoulder.distanceTo(l.elbow),rig.upperArm);
      near(l.elbow.distanceTo(l.wrist),rig.forearm);
      assert.ok(Object.values(f.angles).every(Number.isFinite));
      const delta=l.hip.y-prev.joints.left.hip.y;
      if(f.phase==='eccentric') assert.ok(delta<=1e-9);
      if(f.phase==='concentric') assert.ok(delta>=-1e-9);
      if(f.phase==='bottom') near(l.hip.y,l.knee.y);
      prev=f;
    }
    assert.deepEqual(prev.pose,first.pose);
    const mid=sample(score,score.steps[0].seconds/duration(score));
    near(mid.joints.left.hip.y,mid.joints.left.knee.y);
  });
}
test('无效目标、时长、角度与权重不能加载',()=>{
  for (const edit of [s=>s.steps[0].to='missing',s=>s.steps[1].seconds=0,s=>s.poses.stand.shin=100,s=>s.steps[1].emphasis.core=-1]){
    const s=defaultScore();edit(s);assert.throws(()=>validate(s));
  }
});
test('复用姿势并拆分片段，保持总时长与计次顺序',()=>{
  const s=defaultScore();
  const seconds=duration(s);
  s.poses.mid=sample(s,1/seconds).pose;
  s.steps[0].seconds=1;
  s.steps.unshift({...s.steps[0],to:'mid'});
  validateCourse(s);
  near(duration(s),seconds);
  assert.deepEqual(sample(s,1/seconds).pose,s.poses.mid);
  s.steps.reverse();
  validate(s);
  assert.throws(()=>validateCourse(s));
});
