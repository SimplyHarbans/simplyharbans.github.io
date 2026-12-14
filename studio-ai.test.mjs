import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

const load = path => readFileSync(new URL('./studio-ai/'+path,import.meta.url),'utf8');
const report = JSON.parse(load('live-evaluation.json'));
const prior = JSON.parse(load('timeout-run.json'));
const inputs = JSON.parse(load('fixtures.json'));

test('the published comparison uses the same fixture digest and model',()=>{
  const provenance = JSON.parse(load('source.json'));
  assert.equal(createHash('sha256').update(load('live-evaluation.json')).digest('hex'),provenance.receiptSha256);
  assert.equal(prior.fixturesSha256,report.fixturesSha256);
  assert.equal(prior.operatorModelSha256,report.operatorModelSha256);
  assert.equal(prior.summary.unavailable,16);
  assert.equal(prior.summary.withheld,0);
  assert.equal(prior.passed,false);
  assert.equal(report.passed,true);
  const html=load('index.html');
  for(const value of [provenance.run,provenance.revision,report.model]) assert.ok(html.includes(String(value)));
});
test('each recorded decision has evidence and unsupported messages never reach review as drafts',()=>{
  for(const row of report.results){
    const fixture = inputs[row.case];
    assert.ok(fixture);
    assert.equal(row.outcome==='withheld',fixture.expected===null);
    assert.ok(row.draftMs>=0 && row.serverMs>=0);
    const calls = row.spans.filter(s=>['proposer','reviewer'].includes(s.role)&&s.status!=='skipped');
    assert.equal(calls.length,row.modelCalls);
    if(row.outcome==='correct') assert.equal(calls.length,2);
    assert.equal(row.spans.at(-1).status,row.outcome==='correct'?'passed':'withheld');
  }
});
test('the studio, case study, CV and AI pages all lead to the same service',()=>{
  for(const file of ['index.html','cv/index.html','workspace/app.mjs','timbre/index.html','ai-engineering/index.html']){
    const page = readFileSync(new URL(file,import.meta.url),'utf8');
    assert.ok(page.includes('studio-ai/'), file);
  }
});

test('the comparison keeps all 16 cases and reports the two changes in outcome',()=>{
  const baseline=JSON.parse(load('first-review.json'));
  assert.equal(baseline.operatorModelSha256,report.operatorModelSha256);
  assert.equal(baseline.fixturesSha256,report.fixturesSha256);
  assert.deepEqual([baseline.summary.correct,report.summary.correct],[4,6]);
  assert.deepEqual([baseline.summary.p95Ms,report.summary.p95Ms],[15321,16548]);
  assert.deepEqual([baseline.summary.modelCalls,report.summary.modelCalls],[23,23]);
  assert.deepEqual(report.results.filter((r,i)=>baseline.results[i].outcome!==r.outcome).map(r=>r.case),['probe-01','probe-02']);
});
