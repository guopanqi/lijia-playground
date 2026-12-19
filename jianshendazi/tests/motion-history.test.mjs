import test from 'node:test';
import assert from 'node:assert/strict';
import {bodyState,getMotionHistory,describe} from '../js/perception/motion-history.js';
function sample(i,dy=0){
  const points=Array.from({length:33},()=>({x:.5,y:.4,visibility:1}));
  points[15].y=.7-dy;
  points[23].y=points[24].y=.65;
  return bodyState({id:100+i,t:i*50,width:800,height:600,points,world:[]});
}
const arm=Array.from({length:41},(_,i)=>sample(i,.4*Math.min(i,40-i)/20));
test('腕部运动按方向分段并可回查原始帧',()=>{
  const events=getMotionHistory(arm);
  assert.deepEqual(events.map(e=>describe(e).title),['左腕相对肩下降','左腕相对肩抬高']);
  for(const event of events){
    assert.equal(event.to,arm.find(f=>f.id===event.end).values[event.key]);
    assert.ok(event.end>event.start);
  }
  assert.deepEqual(getMotionHistory(arm,.2),[]);
});
test('滤除单帧跳动，遮挡、时钟中断和尺寸变化均断段',()=>{
  const baseline=Array.from({length:30},(_,i)=>sample(i,i===7?.6:0));
  assert.deepEqual(getMotionHistory(baseline),[]);
  for(const kind of ['time','visibility','size']){
    const frames=Array.from({length:30},(_,i)=>sample(i,i<15?0:.5));
    if(kind==='visibility')frames[14].values['left.wrist']=null;
    for(const f of frames.slice(15)){
      if(kind==='time')f.t+=400;
      if(kind==='size')f.width+=20;
    }
    assert.deepEqual(getMotionHistory(frames),[]);
  }
});
test('二维角度使用真实宽高比，丢失关节不补零',()=>{
  const f=sample(0);f.points[13].x=.725;
  f.points[11].y=.1;
  assert.equal(bodyState(f).values['left.elbow'],90);
  f.points[15].visibility=.1;
  assert.equal(bodyState(f).values['left.elbow'],null);
});
test('稳定时长只延续到可见区间，禁止把短暂缺失描述成停留',()=>{
  const frames=Array.from({length:50},(_,i)=>sample(i,.02*Math.min(i,20)));
  frames[35].values['left.wrist']=null;
  const [event]=getMotionHistory(frames);
  assert.ok(event.holdMs>=500&&event.holdMs<=750);
});
