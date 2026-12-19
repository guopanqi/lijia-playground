import test from 'node:test';
import assert from 'node:assert/strict';
import {SquatSession} from '../js/training/squat-session.js';
import {store} from '../js/core/store.js';

test('视觉跟练只接受相机计次，暂停时忽略迟到的识别结果',()=>{
  const session=new SquatSession();
  session.setsLog=[{completed:0}];
  store.set({workout:{status:'active',vision:true,rep:0,setIndex:0,targetReps:10,totalCompletedReps:0}});
  session.onRepComplete();
  assert.equal(session.w.rep,0);
  session.onRepComplete('camera');
  session.pause();
  session.onRepComplete('camera');
  assert.equal(session.w.rep,1);
  session.setW({vision:false,status:'active'});
  session.onRepComplete('camera');
  assert.equal(session.w.rep,1);
  session.onRepComplete();
  assert.equal(session.w.totalCompletedReps,2);
});
