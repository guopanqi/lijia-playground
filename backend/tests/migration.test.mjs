import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createPlaygroundServer} from '../server.mjs';
import {mergeBackup} from '../../health-bank/backup.js';

test('备份按 ID 合并且拒绝无效记录',()=>{
  const e={id:'test',type:'动',title:'散步',at:new Date().toISOString()};
  const backup={format:'qixue-ledger-v1',entries:[e,e]};
  assert.deepEqual(mergeBackup([],backup),[e]);
  assert.deepEqual(mergeBackup([e],backup),[e]);
  assert.throws(()=>mergeBackup([e],{...backup,entries:[{}]}));
});
test('Pages 预检覆盖全部接口，拒绝其他来源',async t=>{
  const server=createPlaygroundServer({env:{}});
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>server.close());
  const base='http://127.0.0.1:'+server.address().port;
  for(const path of ['/api/summary','/api/tongue','/api/intake','/api/intake/status','/api/intake/photo']){
    const origin='https://guopanqi.github.io';
    const response=await fetch(base+path,{method:'OPTIONS',headers:{origin}});
    assert.equal(response.status,204);
    assert.equal(response.headers.get('access-control-allow-origin'),origin);
    assert.equal((await fetch(base+path,{method:'OPTIONS',headers:{origin:'https://example.org'}})).status,403);
  }
});
