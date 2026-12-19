import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fit,measure} from '../js/perception/retarget.js';
import {SQUAT_SPEC} from '../js/exercises/squat/spec.js';
import {sample,defaultScore} from '../js/exercises/squat/motion.js';
const rig=SQUAT_SPEC.biomechanics;
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-6);
test('肩髋丢失时隐藏人体，膝盖遮挡时不输出该侧角度',()=>{
  const p=Array.from({length:33},()=>({x:.5,y:.5,visibility:1}));
  p[23].visibility=.1;
  assert.equal(fit(p,p,null,0),null);
  assert.equal(measure(p,640,480)[0],null);
});
test('画面宽高比参与角度计算',()=>{
  const p=Array.from({length:33},()=>({x:.5,y:.5,visibility:1}));
  p[23].x=.25;p[23].y=0;p[27].x=.25;p[27].y=1;
  near(measure(p,800,400)[0].knee,90);
});
test('非对称动作保留左右差异，固定肢段长度并保留抬脚',()=>{
  const world=Array.from({length:33},()=>({x:0,y:0,z:0}));
  const points=world.map(()=>({x:.5,y:.5,visibility:1}));
  const {joints}=sample(defaultScore(),.5);
  for(const [i,side] of ['left','right'].entries()){
    for(const [k,n] of Object.entries({hip:23,knee:25,ankle:27,shoulder:11,elbow:13,wrist:15,heel:29,tip:31})){
      const {x,y,z}=joints[side][k];world[n+i]={x,y:-y,z:-z};
    }
    world[7+i]={x:i?-.1:.1,y:-1.2,z:0};
  }
  world[27].y-=.2;world[15].y-=.2;
  const f=fit(world,points,null,50);
  const {left,right}=f.joints;
  assert.ok(left.ankle.y>right.ankle.y);
  assert.ok(left.wrist.y>right.wrist.y);
  near(right.ankle.y,rig.ankleHeight);
  for(const side of [left,right]){
    near(side.shoulder.distanceTo(side.elbow),rig.upperArm);
    near(side.hip.distanceTo(side.knee),rig.thigh);
    near(side.ankle.distanceTo(side.knee),rig.shin);
  }
});
