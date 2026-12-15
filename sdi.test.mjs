import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {reference,changes,assessRelease} from './ai-engineering/release.mjs';

test('the published CV is the reviewed two-page version and downloads bypass earlier cached versions',()=>{
  const bytes=readFileSync(new URL('Harbans-Grewal-CV.pdf',import.meta.url));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),'e064143acf8a69e92ab0bd5648eb580bc14ae0817b2823db94c03d97d053a187');
  for (const path of ['index.html','cv/index.html','ai-engineering/index.html','engineering/index.html','work/wallenius-wilhelmsen/index.html']){
    const html=readFileSync(new URL(path,import.meta.url),'utf8');
    assert.ok(html.includes('Harbans-Grewal-CV.pdf?v=20261215-e064143a'));
  }
});
test('a release needs the right build and the right business result',()=>{
  const expected={
    ready:'Release verified', runtime:'Deployment unverified', wrong:'Pause rollout',
    stale:'Outcome unverified', late:'Outcome unverified', missing:'Outcome unverified'
  };
  for(const [key,delta] of Object.entries(changes)){
    const result=assessRelease({...reference,...delta});
    assert.equal(result.outcome,expected[key]??'Hold release',key);
    const blocked=result.checks.findIndex(check=>check.status==='Hold');
    if(blocked>=0) assert.ok(result.checks.slice(blocked+1).every(check=>check.status==='Pending'),key);
    assert.equal(blocked===-1,key==='ready',key);
  }
  for(const key of Object.keys(reference).filter(k=>k!=='schemaCompatible')){
    const state={...reference};delete state[key];
    assert.notEqual(assessRelease(state).outcome,'Release verified');
  }
  assert.equal(assessRelease({...reference,recovery:'rollback',schemaCompatible:true}).outcome,'Release verified');
});

test('a stale, invalid or late observation cannot verify a release even when it contains the expected unit',()=>{
  const readWith=delta=>assessRelease({...reference,read:{...reference.read,...delta}});
  for (const elapsedMs of [0,1999,2000]) assert.equal(readWith({elapsedMs}).outcome,'Release verified');
  for(const delta of [
    {build:'old'}, {page:'forecast-6'}, {units:undefined}, {units:'A'}, {units:[null]}, {units:Array(1)},
    ...[-1,2001,Infinity,NaN,undefined,null,'420'].map(elapsedMs=>({elapsedMs}))
  ]){
    const result=readWith(delta);
    assert.equal(result.outcome,'Outcome unverified');
    assert.equal(result.checks.at(-1).status,'Pending');
  }
  for(const units of [[],['B'],['A','A'],['A','B']]){
    assert.equal(readWith({units}).outcome,'Pause rollout');
  }
  assert.equal(assessRelease({...reference,...changes.patch,...changes.late}).outcome,'Hold release');
  assert.equal(assessRelease({...reference,...changes.runtime,...changes.wrong}).outcome,'Deployment unverified');
});

test('the forecast panel offers every release scenario exactly once',()=>{
  const html=readFileSync('ai-engineering/index.html','utf8');
  const menu=html.split('id="gate-example">')[1].split('</select>')[0];
  assert.deepEqual([...menu.matchAll(/option value="([^"]+)"/g)].map(m=>m[1]).sort(),Object.keys(changes).sort());
  assert.match(menu,/value="wrong" selected/);
});
