import {defaultScore} from '../js/exercises/squat/motion.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createObserver} from '../js/perception/squat-observer.js';

function session(){
  const observer=createObserver(defaultScore());
  let t=0,frame;
  function feed(angle,n=1,view='side'){
    const p=Array.from({length:33},()=>({x:.5,y:.3,visibility:1}));
    p[23].y=p[24].y=.52+angle*.001;
    if(view==='front')p[12].x=.84;
    for(let i=0;i<n;i++){
      frame=observer.observe(view==='missing'?null:p,[{knee:angle,thigh:85},null],640,480,t);
      t+=50;
    }
    return frame;
  }
  function rep(steps,peak=100){
    feed(4,12);
    for(let i=1;i<=steps;i++)feed(peak*i/steps);
    for(let i=20;i>=0;i--)feed(peak*i/20);
    return feed(4,10);
  }
  return {rep,feed};
}
test('侧面计次、个人幅度变化和节奏提示',()=>{
  const {rep}=session();
  for(let i=1;i<=3;i++){
    const {count,summary}=rep(40);
    assert.equal(count,i);assert.deepEqual(summary.flags,[]);
  }
  const s=rep(12,72).summary;
  assert.equal(s.rep,4);
  assert.deepEqual(s.flags,['fast_descent','shallower_than_recent']);
  assert.ok(!('points' in s));
});
test('遮挡中断、正面和小幅晃动不计次',()=>{
  const {feed,rep}=session();
  feed(4,15);feed(90,12);feed(0,10,'missing');
  assert.equal(feed(4,16).count,0);
  feed(90,10,'front');assert.equal(feed(4,16).count,0);
  assert.equal(rep(20,30).count,0);
});
