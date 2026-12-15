import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync,rmSync,copyFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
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

test('the language comparison separates correct drafts, withholding, workload and latency',()=>{
  const html = load('index.html');
  assert.match(html,/href="#language-results"/);
  const table = html.split('<table class="run-comparison"')[1].split('</table>')[0];
  const rows = [...table.matchAll(/<th scope="row">([^<]+)<\/th><td>([^<]+)<\/td><td>([^<]+)<\/td>/g)];
  assert.deepEqual(rows.map(row=>row.slice(1)),[
    ['English · correct drafts','3/4','4/4'],
    ['Norwegian · correct drafts','1/4','2/4'],
    ['English · correctly withheld','4/4','4/4'],
    ['Norwegian · correctly withheld','4/4','4/4'],
    ['Calls per correct draft','5.75','3.83'],
    ['Draft latency at p95','15.32 s','16.55 s']
  ]);
  assert.match(table,/aria-describedby="workload-note"/);
  assert.match(html,/used these examples for tuning/);
});

test('the publication check rejects inconsistent receipts even under optimised Python', t=>{
  const root = mkdtempSync(join(tmpdir(),'studio-receipts-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  for(const dir of ['studio-ai','templates']) mkdirSync(join(root,dir));
  const files=['timeout-run','first-review','live-evaluation','source','fixtures'];
  for(const name of files) writeFileSync(join(root,'studio-ai',name+'.json'),load(name+'.json'));
  copyFileSync(new URL('templates/studio-ai.html',import.meta.url),join(root,'templates/studio-ai.html'));
  const check = ()=>spawnSync('python3',['-B','-O','-c',
    'import sys; from pathlib import Path; from scripts.build_studio import studio; studio(Path(sys.argv[1]))',root],
    {cwd:new URL('.',import.meta.url),encoding:'utf8'});
  const original=check();
  assert.equal(original.status,0,original.stderr);
  for(const [name,edit,reason] of [
    ['first-review', r=>r.summary.p95Ms++, /summary p95Ms/],
    ['first-review', r=>r.summary.callsPerCorrect=3.83, /summary callsPerCorrect/],
    ['first-review', r=>r.results[1].traceId=r.results[0].traceId, /trace ID/],
    ['first-review', r=>r.results[0].spans[2].status='skipped', /incomplete decision/],
    ['first-review', r=>r.results[0].draftMs=-1, /timings/],
    ['timeout-run', r=>r.results[6].outcome='withheld', /outcome/],
    ['timeout-run', r=>r.results[0].modelCalls=0, /model calls/],
    ['timeout-run', r=>r.results.pop(), /case order or coverage/],
    ['live-evaluation', r=>r.results[0].case='changed', /published receipt/]
  ]){
    const path=join(root,'studio-ai',name+'.json');
    const raw=load(name+'.json'), changed=JSON.parse(raw);
    edit(changed);
    writeFileSync(path,JSON.stringify(changed));
    const result=check();
    assert.equal(result.status,1,name);
    assert.match(result.stderr,reason);
    writeFileSync(path,raw);
  }
});
