import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');
const {engagements} = JSON.parse(read('content/career.json'));

test('each case has a native chapter index before the article with working jump targets', () => {
  for (const {slug, sections} of engagements) {
    const html = read(`work/${slug}/index.html`);
    const contents = html.match(/<details class="case-contents">([\s\S]*?)<\/details>/)?.[1];
    assert.ok(contents && html.indexOf(contents) < html.indexOf('id="section-0"'), slug);
    assert.match(contents, /<summary\b[^>]*>On this page/);
    const nav = contents.match(/<nav aria-label="On this page">([\s\S]*?)<\/nav>/)?.[1];
    const links = [...nav.matchAll(/href="#([^"]+)"/g)].map(match => match[1]);
    assert.ok(contents.includes(`${links.length} sections`), slug);
    assert.deepEqual(links.filter(id => id.startsWith('section-')), sections.map((_, i) => 'section-' + i), slug);
    for (const id of links) assert.equal(html.split(`id="${id}"`).length, 2, `${slug} #${id}`);
    assert.ok(contents.includes('Harbans-Grewal-CV.pdf') && contents.includes('class="stack-text"'), slug);
  }
});

test('the forecast benchmark and fictional manifest link to the relevant decision in both directions', () => {
  const benchmark = read('work/wallenius-wilhelmsen/index.html').split('id="section-4"')[1].split('</section>')[0];
  const planner = read('port-call/index.html');
  assert.match(benchmark, /69,888/);
  assert.match(benchmark, /href="\.\.\/\.\.\/port-call\/\?goal=orders&amp;priority=B2#priority-review">separate fictional cargo exercise/);
  assert.match(planner, /id="priority-review"/);
  assert.match(planner, /href="\.\.\/work\/wallenius-wilhelmsen\/#section-4">Client case/);
});
