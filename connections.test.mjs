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
