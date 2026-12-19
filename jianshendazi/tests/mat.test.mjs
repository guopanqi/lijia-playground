import {test} from 'node:test';
import assert from 'node:assert/strict';
import {matMoves,matMotion} from '../js/exercises/mat.js';
import {matObserver} from '../js/perception/mat-observer.js';
import {SQUAT_SPEC} from '../js/exercises/squat/spec.js';
const rig=SQUAT_SPEC.biomechanics;
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-7,x+' != '+y);
function project(f,t,mirror){
  const points=Array.from({length:33},()=>({visibility:0}));
  for(const [i,side] of ['left','right'].entries()){
    for(const [k,n] of Object.entries({shoulder:11,elbow:13,wrist:15,hip:23,knee:25,ankle:27})){
      const {z,y}=f.joints[side][k];
      points[n+i]={x:.5+mirror*z/3,y:.85-y/1.5,visibility:1};
    }
  }
  return {points,width:1200,height:600,t,id:t};
}
for(const id of Object.keys(matMoves)){
  const m=matMotion(id);
  test(id+' · 姿势、偏差、骨长与循环',()=>{
    const s=m.validate(m.defaultScore());
    const [,field,value]=m.example;
    for(const v of [m.peak[field],value]){
      s.poses.peak[field]=v;m.validate(s);
      for(let i=0;i<=240;i++){
        const f=m.sample(s,i/240);
        for(const j of [f.joints.left,f.joints.right]){
          near(j.wrist.distanceTo(j.elbow),rig.forearm);
          near(j.elbow.distanceTo(j.shoulder),rig.upperArm);
          near(j.ankle.distanceTo(j.knee),rig.shin);
          near(j.knee.distanceTo(j.hip),rig.thigh);
          for(const p of Object.values(j))assert.ok(p.y>=-1e-6,id+' '+i+' '+p.y);
        }
      }
      assert.deepEqual(m.sample(s,0).joints,m.sample(s,1).joints);
    }
  });
  test(id+' · 参数边界不穿地',()=>{
    for(const bound of [1,2]){
      const pose=Object.fromEntries(Object.entries(m.fields).map(([k,v])=>[k,v[bound]]));
      const f=m.solve(pose);
      for(const j of [f.joints.left,f.joints.right]){
        for(const [k,p] of Object.entries(j))assert.ok(p.y>=-1e-6,k+' '+p.y);
      }
    }
  });
  test(id+' · 双向侧面投影及持续遮挡',()=>{
    for(const direction of [1,-1]){
      const s=m.defaultScore(),obs=matObserver(id);
      let state;
      const end=m.duration(s)*1000;
      for(let t=-500;t<=end+300;t+=40){
        const f=m.sample(s,Math.max(0,Math.min(1,t/end)));
        state=obs.observe(project(f,t,direction));
      }
      assert.equal(state.count,m.fields.reach?2:1);
      assert.equal(obs.observe({t:end+500}).count,state.count);
    }
  });
}
