import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {renderTake,cut,rate} from './blog/listening.mjs';
import {capacity} from './blog/review-time.mjs';
import {simulate,defaults} from './ai-engineering/decision.mjs';

const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const blog=read('blog/index.html');
const posts=readdirSync('content/blog').filter(name=>name.endsWith('.md'));
test('the journal preserves the original five routes and every note has an index entry and a reading path',()=>{
  const slugs=posts.map(name=>name.replace(/^\d+-|\.md$/g,''));
  for(const slug of ['availability','ready-but-unavailable','model-change','retrieval','delivery'])assert.ok(slugs.includes(slug));
  assert.equal(new Set(slugs).size,slugs.length);
  assert.ok(slugs.length>=13);
  for(const slug of slugs){
    assert.equal(blog.split('href="./'+slug+'/"').length,2);
    const html=read('blog/'+slug+'/index.html');
    assert.match(html,/<meta property="og:type" content="article">/);
    assert.ok(html.includes('https://simplyharbans.github.io/blog/'+slug+'/'));
    assert.ok(html.includes('class="next"'));
    assert.doesNotMatch(html.match(/<article[\s\S]*?<\/article>/)[0],/wallenius|wilhelmsen|walwil|wider[øo]e|norwegian group|storebrand|jpmorgan|cognizant|\/work\/|[A-Z]{2,8}-\d{4,}/i);
  }
});
test('the edit removes a quarter-second pickup only from the replacement recording',()=>{
  const a=renderTake(6),b=renderTake(7);
  assert.equal(a.length,b.length);
  assert.equal(cut,rate/2);
  assert.ok(a.slice(0,cut).every(x=>x===0));
  assert.ok(b.slice(0,cut-rate/4).every(x=>x===0));
  assert.ok(b.slice(cut-rate/4,cut).some(x=>Math.abs(x)>.1));
  for(const take of [a,b]){
    assert.ok(take.every(x=>Math.abs(x)<1));
    assert.ok(take.slice(cut).some(x=>Math.abs(x)>.12));
  }
});
test('human review can reduce throughput even when the total effort drops',()=>{
  assert.deepEqual(capacity(5),{count:12,waiting:8,total:120});
  assert.equal(capacity(3).count,20);
  assert.equal(capacity(1).count,20);
  assert.throws(()=>capacity(0));
});
test('a hiring reader reaches the overview, stack and CV without starting a demo',()=>{
  const home=read('index.html');
  for (const href of ['#overview','#stack','cv/'])assert.ok(home.split('class="clients"')[0].includes('href="'+href+'"'));
  const overview=home.split('id="overview"')[1].split('</section>')[0];
  assert.ok(overview.replace(/<[^>]+>/g,'').trim().split(/\s+/).length<=135);
  assert.match(overview,/JPMorgan Chase[\s\S]*45 [\s\S]*10 /);
  assert.doesNotMatch(home,/HarryGrewal/);
});
const cases={
 'first-note':[['source','stale','Source authority'],['source','conflict','Source authority']],
 'missing-wheel':[['tool','self','Tool scope'],['tool','write','Tool scope']],
 'printed-ticket':[['release','patch','Release approval'],['release','approval','Release approval'],['release','runtime','Deployment identity']],
 'partial-pickup':[['release','recovery','Release approval'],['release','drift','Canary',1,170],['release','slow','Canary',0,640]]
};
for(const [slug,checks] of Object.entries(cases))test('the published '+slug+' links reproduce the stated decision',()=>{
  const html=read('blog/'+slug+'/index.html');
  const urls=[...html.matchAll(/href="([^"]+#walkthrough)"/g)].map(m=>new URL(m[1].replaceAll('&amp;','&'),'https://simplyharbans.github.io/blog/'+slug+'/'));
  for(const [param,value,stage,errors,p95] of checks){
    const input=urls.find(u=>u.pathname==='/ai-engineering/'&&u.searchParams.get(param)===value);
    assert.ok(input,value);
    const result=simulate({...defaults,...Object.fromEntries(input.searchParams)});
    assert.equal(result.checks.find(r=>r.status==='Hold').stage,stage);
    assert.equal(result.suite.filter(r=>r.pass).length,5);
    assert.deepEqual(result.units,['A']);
    if(stage==='Canary')assert.deepEqual([result.canary.errors,result.canary.p95],[errors,p95]);
    else assert.equal(result.canary,null);
  }
});
