import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {lessons, latency, replayPath, examples, readings} from './field-guide/paths.mjs';
import {topics} from './field-guide/topics.mjs';
import {walkthroughs} from './field-guide/walkthroughs.mjs';
import {defaults, simulate} from './ai-engineering/decision.mjs';
import {architecture, recordedCase, evaluationSummary} from './ai-engineering/app.mjs';
import {explain} from './studio-ai/traces.mjs';

const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const report=name=>JSON.parse(read('studio-ai/'+name+'.json'));
const site='https://simplyharbans.github.io/';

test('every forecast check links to a matching question, article and reproducible blocker',()=>{
  assert.deepEqual(simulate(defaults).checks.map(c=>c.stage),Object.keys(lessons));
  for(const [stage,[id,subject,slug]] of [...Object.entries(lessons),['Canary',latency]]){
    assert.equal(topics.find(t=>t.id===id)?.topic,subject);
    assert.ok(read('blog/'+slug+'/index.html').includes('<article'));
    const url=new URL(replayPath(id),site+'field-guide/');
    assert.equal(url.pathname+url.hash,'/ai-engineering/#walkthrough');
    const run=simulate({...defaults,...Object.fromEntries(url.searchParams)});
    assert.equal(run.checks.find(c=>c.status==='Hold').stage,stage,id);
    if(stage==='Canary')assert.equal(run.canary.errors,id===latency[0]?0:1);
  }
});

test('the earlier paired comparison links to the same labelled message in all three runs',()=>{
  const fixtures=report('fixtures');
  const runs=['timeout-run','first-review','live-evaluation'].map(report);
  assert.deepEqual(evaluationSummary(),{
    total:11,clear:6,unsuitable:5,
    small:{clearDrafts:2,unsuitableWithheld:5},large:{clearDrafts:5,unsuitableWithheld:5}
  });
  for(let index=0;index<11;index++){
    const item=recordedCase(index);
    const input=fixtures[item.fixtureId];
    assert.equal(input.text,item.message);
    assert.equal(Boolean(input.expected),item.draft);
    for(const run of runs)assert.ok(run.results.some(row=>row.case===item.fixtureId));
  }
});

test('the two links in the timeout article distinguish an outage from a reviewer miss',()=>{
  const html=read('blog/ready-but-unavailable/index.html');
  const urls=[...html.matchAll(/href="([^"]+#traces)"/g)].map(m=>new URL(m[1].replaceAll('&amp;','&'),site+'blog/ready-but-unavailable/'));
  assert.equal(urls.length,2);
  const [earlier,later]=urls.map(url=>{
    assert.equal(url.pathname,'/studio-ai/');
    const row=run=>report(run).results.find(row=>row.case===url.searchParams.get('case'));
    return [row(url.searchParams.get('run')),row('live-evaluation')];
  });
  assert.deepEqual(earlier.map(r=>r.outcome),['unavailable','withheld']);
  assert.match(explain(earlier[0]),/timed out/);
  assert.doesNotMatch(explain(earlier[1]),/timed out/);
  assert.deepEqual(later.map(r=>r.outcome),['missed','correct']);
  assert.match(explain(later[0]),/second reading disagreed/);
});

test('static and interactive titles omit terminal full stops',()=>{
  for(const stage of Object.values(architecture))assert.ok(!stage.title.endsWith('.'));
  for(const path of ['ai-engineering','blog','lab','studio-ai','field-guide']){
    const html=read(path+'/index.html');
    for(const [,heading] of html.matchAll(/<h[1-4]\b[^>]*>(.*?)<\/h[1-4]>/gs))
      assert.doesNotMatch(heading.replace(/<[^>]+>/g,'').trim(),/\.$/,path);
  }
});

test('the four field guide steps have worked answers and open matching exercises',()=>{
  const nav=read('field-guide/index.html').split('aria-label="Learning path">')[1].split('</nav>')[0];
  const steps=[...nav.matchAll(/href="#([^"]+)"/g)].map(([,id])=>id);
  assert.deepEqual(steps,['BE12','SD03','SE02','EV03']);
  for(const id of steps)assert.ok(walkthroughs[id],id);
  assert.deepEqual(steps.map(id=>examples[id][0]),[
    'port-call/#planner','lab/?limit=100#cache','lab/#retrieval','lab/#judge'
  ]);
});

test('field guide examples resolve to existing exercises, recordings and articles',()=>{
  const ids=new Set(topics.map(topic=>topic.id));
  for(const [id,[path,label]] of Object.entries(examples)){
    assert.ok(ids.has(id)&&label,id);
    const url=new URL(path,site);
    const html=read(url.pathname.slice(1)+'index.html');
    if(url.hash.startsWith('#/')){
      assert.equal(url.pathname+url.hash,'/workspace/#/demo');
    }else if(url.hash){
      assert.ok(html.includes('id="'+url.hash.slice(1)+'"'),path);
    }
    if(url.searchParams.has('case')){
      const row=report(url.searchParams.get('run')).results.find(r=>r.case===url.searchParams.get('case'));
      assert.ok(row,path);
      if(id==='SD02')assert.equal(row.outcome,'unavailable');
      if(id==='EV18')assert.match(explain(row),/second reading disagreed/);
      if(id==='LM09')assert.match(explain(row),/source or ambiguity check/);
    }
  }
  for(const [id,[slug,title]] of Object.entries(readings)){
    assert.ok(ids.has(id)&&title,id);
    assert.ok(read('blog/'+slug+'/index.html').includes('<article'),slug);
  }
});
