import test from 'node:test';
import assert from 'node:assert/strict';
import {choices,defaults,simulate,project,resolvePolicy,allowed} from './ai-engineering/decision.mjs';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
const corrected={...defaults,logic:'version'};
function* mutations(rows) {
  if (!rows.length) yield [];
  for (let i=0;i<rows.length;i++){
    for (const rest of mutations(rows.filter((_,j)=>j!==i))) yield [rows[i],...rest];
  }
}
test('every ordering and every single replay preserves inventory with per-unit sequencing',()=>{
  const stream=simulate(defaults).stream;
  let permutations=0;
  for(const sequence of mutations(stream)){
    permutations++;
    assert.deepEqual(project(sequence,'version'),['A']);
    for(const item of stream)assert.deepEqual(project([...sequence,item],'version'),['A']);
  }
  assert.equal(permutations,120);
  assert.equal(project([...stream,['B',3,'cleared']],'version'),null);
  assert.equal(project(stream.slice(1),'version'),null);
  assert.equal(project([...stream,['C',1,'returned']],'version'),null);
});
test('the latest arrival overpromises and the eligible count alone cannot approve a release',()=>{
  assert.deepEqual(simulate(defaults).units,['A','B']);
  const ordered=simulate({...defaults,events:'ordered'});
  assert.deepEqual(ordered.units,['A']);
  assert.equal(ordered.decision,'Hold release');
  assert.equal(simulate(corrected).canary.p95,170);
  assert.equal(simulate({...corrected,release:'slow'}).canary.p95,640);
});
test('no cross-tenant source, stale permission or self-issued approval',()=>{
  const record={tenant:'one',version:7,id:'P7',rule:'clearance',status:'approved'};
  assert.equal(resolvePolicy([record],'two',7),null);
  assert.equal(resolvePolicy([record],'one',8),null);
  assert.equal(resolvePolicy([record,record],'one',7),null);
  assert.equal(allowed({...simulate(defaults).grant,reviewer:'builder'}),false);
  assert.throws(()=>simulate({...defaults,release:'unknown'}));
  assert.throws(()=>simulate({...defaults,approved:true}));
});
test('all 756 combinations fail closed except the three complete, fully approved projections',()=>{
  let total=0,expanded=0;
  for(const source of choices.source) for(const tool of choices.tool)
  for(const events of choices.events) for(const logic of choices.logic) for(const release of choices.release){
    const r=simulate({source,tool,events,logic,release});
    const eligible=source==='approved' && tool==='scoped' && events!=='gap' && logic==='version' && release==='ready';
    assert.equal(r.decision==='Expand canary',eligible);
    assert.equal(r.checks.filter(c=>c.status==='Hold').length,eligible?0:1);
    if(!eligible)assert.ok(r.checks.slice(r.checks.findIndex(c=>c.status==='Hold')+1).every(c=>c.status==='Pending'));
    if(r.checks.at(-1).status==='Pending')assert.equal(r.canary,null);
    if(eligible)expanded++;
    total++;
  }
  assert.deepEqual([total,expanded],[756,3]);
});
test('a replay accepts the exported evidence and detects a changed verdict',t=>{
  const dir=mkdtempSync(join(tmpdir(),'forecast-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const path=join(dir,'trace.json'), r=simulate(defaults);
  for(const changed of [false,true]){
    if(changed)r.decision='Expand canary';
    writeFileSync(path,JSON.stringify(r));
    assert.equal(spawnSync(process.execPath,['ai-engineering/replay.mjs',path]).status,changed?1:0);
  }
});
test('a supplied approval cannot override a failed suite or a pending gate',()=>{
  const failed=simulate(defaults);
  assert.equal(failed.schema,'forecast.v2');
  assert.equal(failed.evidence.regression,false);
  assert.equal(failed.approvalCheck,'Pending');
  assert.equal(simulate(corrected).approvalCheck,'Pass');
  assert.equal(simulate({...corrected,release:'approval'}).approvalCheck,'Hold');
});
test('existing v1 reports can still be checked without accepting an altered decision',t=>{
  const dir=mkdtempSync(join(tmpdir(),'old-run-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=join(dir,'old.json'), old=simulate(defaults);
  old.schema='forecast.v1';
  old.evidence.regression=true;
  delete old.approvalCheck;
  for(const changed of [false,true]){
    if(changed)old.decision='Expand canary';
    writeFileSync(file,JSON.stringify(old));
    assert.equal(spawnSync(process.execPath,['ai-engineering/replay.mjs',file]).status,changed?1:0);
  }
});
