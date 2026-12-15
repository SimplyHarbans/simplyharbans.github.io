import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {reference,changes,assessRelease} from './ai-engineering/release.mjs';

test('the published CV is the reviewed two-page version and downloads bypass earlier cached versions',()=>{
  const bytes=readFileSync(new URL('Harbans-Grewal-CV.pdf',import.meta.url));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),'1b0643ac7ed4905ccb1bfe6c3343e537e1a166f1955335555249bdff5bd6e1f3');
  for (const path of ['index.html','cv/index.html','ai-engineering/index.html','engineering/index.html','work/wallenius-wilhelmsen/index.html']){
    const html=readFileSync(new URL(path,import.meta.url),'utf8');
    assert.ok(html.includes('Harbans-Grewal-CV.pdf?v=20261215-1b0643ac'));
  }
});
test('public release exercise distinguishes blocked candidates from unverified deployments',()=>{
  for(const [key,delta] of Object.entries(changes)){
    const result=assessRelease({...reference,...delta});
    assert.equal(result.outcome,key==='ready'?'Release verified':key==='runtime'?'Deployment unverified':'Hold release');
    const blocked=result.checks.findIndex(check=>check.status==='Hold');
    if(blocked>=0) assert.ok(result.checks.slice(blocked+1).every(check=>check.status==='Pending'));
  }
  for(const key of Object.keys(reference).filter(k=>k!=='schemaCompatible')){
    const state={...reference};delete state[key];
    assert.notEqual(assessRelease(state).outcome,'Release verified');
  }
  assert.equal(assessRelease({...reference,recovery:'rollback',schemaCompatible:true}).outcome,'Release verified');
});
