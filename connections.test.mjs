import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync,readdirSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {topics} from './field-guide/topics.mjs';
import {createHash} from 'node:crypto';
const root = 'https://simplyharbans.github.io/';
function pages(dir='.') {
  return readdirSync(dir,{withFileTypes:true}).flatMap(entry=>{
    const file=join(dir,entry.name);
    if(entry.name.startsWith('.')||['node_modules','test-results','acceptance','studio-workspace/source'].includes(file))return [];
    return entry.isDirectory()?pages(file):entry.name==='index.html'?[file]:[];
  });
}
const all=pages(), pdf='Harbans-Grewal-CV.pdf';
const version=createHash('sha256').update(readFileSync(pdf)).digest('hex').slice(0,8);
test('published pages resolve internal links, anchors and script assets, including archived base URLs',()=>{
  const errors=new Set();
  for(const file of all){
    const html=readFileSync(file,'utf8');
    const base=new URL(html.match(/<base href="([^"]+)"/)?.[1]??'', new URL(file,root));
    for(const [,raw] of html.matchAll(/(?:href|src)="([^"]+)"/g)){
      const url=new URL(raw.replaceAll('&amp;','&'),base);
      if(url.origin!=='https://simplyharbans.github.io') continue;
      let path=decodeURIComponent(url.pathname.slice(1))||'.';
      if(!existsSync(path)){errors.add(file+' → '+raw);continue}
      if(statSync(path).isDirectory())path=join(path,'index.html');
      if(!existsSync(path))errors.add(file+' → '+raw);
      if(path===pdf&&!url.searchParams.get('v')?.endsWith(version))errors.add('stale PDF in '+file);
      const fragment=decodeURIComponent(url.hash.slice(1));
      if(!fragment||!path.endsWith('.html')||fragment.startsWith('/'))continue;
      if(path==='field-guide/index.html' && topics.some(topic=>topic.id===fragment))continue;
      if(path==='desk/index.html' && readFileSync('desk/app.mjs','utf8').includes("location.hash==='#"+fragment+"'"))continue;
      const target=readFileSync(path,'utf8');
      if(!target.includes('id="'+fragment+'"'))errors.add(file+' → '+raw);
    }
  }
  assert.deepEqual([...errors],[]);
});
test('the web CV links every client to a case study and includes the current public name',()=>{
  const cv=readFileSync('cv/index.html','utf8');
  assert.doesNotMatch(cv,/\bIndia\b/i);
  for(const slug of ['wallenius-wilhelmsen','wideroe-norwegian','storebrand-spp','jpmorgan-chase']){
    assert.ok(cv.includes('../work/'+slug+'/'));
    assert.ok(readFileSync('work/'+slug+'/index.html','utf8').includes('Related public work'));
  }
});
test('four key engagements lead, earlier client projects and freelance work stay distinct',()=>{
  const html=readFileSync('index.html','utf8');
  const rows=[...html.matchAll(/<article class="work-row">.*?<h3><a href="work\/([^/]+)\//g)];
  assert.deepEqual(rows.map(r=>r[1]),['wallenius-wilhelmsen','wideroe-norwegian','storebrand-spp','jpmorgan-chase']);
  const {engagements}=JSON.parse(readFileSync('content/career.json','utf8'));
  const earlier=JSON.stringify(engagements[4]),products=JSON.stringify(engagements[5]);
  assert.match(earlier,/SAS Cargo.*TUI UK.*tracking and managing Cisco devices/);
  assert.doesNotMatch(earlier,/Characterdaily|Vowels/);
  assert.match(products,/Characterdaily.*Vowels/);
  assert.doesNotMatch(products,/SAS Cargo|TUI UK|Cisco/);
  for(const page of [html,readFileSync('cv/index.html','utf8'),readFileSync('work/wideroe-norwegian/index.html','utf8')]){
    assert.match(page,/Widerøe users to Norwegian/);
    assert.match(page,/SAP Customer Data Cloud/);
  }
});
test('the hero links to eight stack areas with paths to the work',()=>{
  const html=readFileSync('index.html','utf8');
  assert.match(html,/<p class="mission">.*href="#stack"/);
  const stack=html.split('id="stack"')[1].split('</section>')[0];
  const areas=[...stack.matchAll(/<article>(.*?)<\/article>/gs)].map(m=>m[1]);
  assert.equal(areas.length,8);
  for(const area of areas)assert.match(area,/<a href=/);
  for(const tech of ['Spring AI','WebFlux','Kotlin','React','Azure','AWS','OpenTelemetry','Terraform','Playwright'])assert.ok(stack.includes(tech));
});

test('the introduction describes the system independently of the client example',()=>{
  const home=readFileSync('index.html','utf8');
  const ai=readFileSync('ai-engineering/index.html','utf8');
  const cv=readFileSync('content/cv.md','utf8');
  for (const intro of [home.split('class="clients"')[0], ai.split('class="ai-ownership"')[0], cv.split('## Highlighted projects')[0]]){
    assert.match(intro,/Software Delivery Intelligence/);
    // The benchmark links to the named case, while the introduction describes
    // the system across projects. Test the wording independently of the URL.
    assert.doesNotMatch(intro.replaceAll('href="work/wallenius-wilhelmsen/#section-4"', ''),/WalWil|Wallenius|Wilhelmsen/i);
  }
  assert.match(home,/work\/wallenius-wilhelmsen\/">Wallenius Wilhelmsen/);
});

test('the engineering stack covers the full professional skill set in context',()=>{
  const stack=readFileSync('index.html','utf8').split('id="stack"')[1].split('</section>')[0].toLowerCase();
  const skills=[
    'solution architecture','technical leadership','cloud-native','generative ai','enterprise architecture',
    'platform engineering','distributed systems','manage distributed teams','mentor engineers','devops',
    'intelligent data pipelines','microsoft azure','amazon web services','event-driven','maven',
    'modular monolith','docker','kafka','kubernetes','full-stack development',
    'java ee','microservices','spring cloud','spring boot','spring security',
    'hibernate','redux','angular 2','react.js','javascript',
    'web services','python','core java','typescript','jdbc',
    'mongodb','sql','jenkins','jsp','bitbucket'
  ];
  assert.deepEqual(skills.filter(skill=>!stack.includes(skill)),[]);
});

test('the hiring pages specify EU/UK client visits and rule out relocation',()=>{
  const home=readFileSync('index.html','utf8');
  for(const page of [home.split('id="overview"')[1].split('</section>')[0],readFileSync('cv/index.html','utf8').split('class="cv-layout"')[0],readFileSync('README.md','utf8')]){
    assert.match(page,/Oslo, Norway/);
    assert.match(page,/EU\/UK client visits and business trips\. No relocation\./i);
  }
  for (const path of ['index.html','cv/index.html','ai-engineering/index.html','blog/index.html','field-guide/index.html']){
    assert.doesNotMatch(readFileSync(path,'utf8'),/available for international delivery|international travel|open to on-site/i);
  }
});

test('the one-minute summary preserves ownership, both migrations and distinct business results',()=>{
  const one=readFileSync('index.html','utf8').split('id="overview"')[1].split('</section>')[0];
  const cases=[...one.matchAll(/<article[^>]*>([\s\S]*?)<\/article>/g)].map(m=>m[1]);
  assert.equal(cases.length,4);
  assert.match(cases[0],/lead architecture and delivery.*AI agents/);
  assert.match(cases[1],/migrated Widerøe users to Norwegian/);
  assert.match(cases[2],/led the migration.*IBM.*Azure Data Factory/);
  assert.match(cases[3],/six teams.*three months to two weeks/);
  for(const path of ['index.html','cv/index.html','work/storebrand-spp/index.html','README.md']){
    const page=readFileSync(path,'utf8');
    assert.match(page,/IBM Integration Bus and MQ to Azure Data Factory/);
    assert.match(page,/Maven packages to GitHub Packages/);
    assert.match(page,/#migration-plan/);
  }
});
