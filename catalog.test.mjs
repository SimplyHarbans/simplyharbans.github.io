import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {options,matches} from './catalog.mjs';
const html = readFileSync(new URL('index.html',import.meta.url),'utf8');
const section = html.split('id="projects"')[1].split('</section>')[0];
const labels = Array.from(section.matchAll(/<small>([^<]+)<\/small>/g), m=>m[1]);

test('every technology opens at least one relevant example', () => {
  assert.equal(labels.length,18);
  for(const option of options) assert.ok(labels.some(label=>matches(label,option)),option);
  for(const label of labels) assert.ok(options.slice(1).some(option=>matches(label,option)),label);
  assert.ok(!matches('JavaScript','Java'));
  assert.ok(!matches('Python · SQLite','SQL'));
  assert.ok(matches('Java · Spring Security','Spring Security'));
});
test('career engagements keep the accepted sequence before the independent product',()=>{
  const career=html.split('id="work"')[1].split('id="intelligence"')[0];
  const sections=['work/wallenius-wilhelmsen/','work/wideroe-norwegian/','work/storebrand-spp/','work/jpmorgan-chase/','work/products-and-earlier-work/'];
  const positions=sections.map(tag=>career.indexOf(tag));
  assert.ok(positions.every((i,n)=>i>0&&(!n||i>positions[n-1])));
  assert.ok(html.indexOf('id="timbre"')>html.indexOf('id="work"'));
  // Hiring entry points lead to the AI evidence and product context. The
  // operational guest workspace remains reachable from the Timbre section.
  for(const target of ['cv/','ai-engineering/','port-call/','field-guide/'])
    assert.ok(html.split('id="work"')[0].includes('href="'+target+'"'),target);
  assert.ok(html.split('id="timbre"')[1].includes('href="workspace/"'));
  for(const target of sections){
    const detail=readFileSync(new URL(target+'index.html',import.meta.url),'utf8');
    assert.ok(detail.includes('class="case-section"'),target);
    assert.ok(detail.includes('Harbans-Grewal-CV.pdf'),target);
  }
});

