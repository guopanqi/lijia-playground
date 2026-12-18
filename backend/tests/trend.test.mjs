import {test} from 'node:test';
import assert from 'node:assert/strict';
import {intradayScores,matchTrendPoints} from '../../health-bank/trend.js';
import {localTime,settle} from '../../health-bank/rules.js';

test('日视图从 04:00 开始，跨午夜仍按发生时间画到现在',()=>{
  const afternoon={id:'a',type:'情',at:'2026-11-26T15:00:00+08:00',tags:[],feeling:'positive'};
  const overnight={id:'b',type:'情',at:'2026-11-27T01:30:00+08:00',tags:[],feeling:'negative',severity:2};
  const calc=settle([afternoon,overnight],'2026-11-26').get('2026-11-26');
  const {points,markers}=intradayScores(calc,'2026-11-27T02:00',localTime);
  assert.deepEqual(points[0],{minute:0,score:60});
  assert.deepEqual(markers,[{minute:660,score:61},{minute:1290,score:59}]);
  assert.deepEqual(points.at(-1),{minute:1320,score:calc.score});
});

test('曲线过渡配对保留两个尺度的拐点',()=>{
  const before=[[0,60],[1,60],[1,62],[2,62]];
  const after=[[0,65],[2,62],[3,61]];
  const pairs=matchTrendPoints(before,after);
  for(const point of before)assert.ok(pairs.some(([from])=>from.every((n,i)=>n===point[i])));
  for(const point of after)assert.ok(pairs.some(([,to])=>to.every((n,i)=>n===point[i])));
});
