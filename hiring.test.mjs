import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const home = read('index.html');
const section = id => home.split('id="' + id + '"')[1].split('</section>')[0];
const workLinks = html => [...html.matchAll(/href="work\/([^/]+)\/"/g)].map(match => match[1]);
const cases = JSON.parse(read('content/career.json')).engagements.slice(0, 4).map(row => row.slug);

test('the first four cases appear once each before the demos, with the same heading and summary structure', () => {
  const intro = home.split('<main id="main">')[1].split('id="demos"')[0];
  const overview = section('overview');
  assert.deepEqual(workLinks(intro), cases);
  assert.deepEqual(workLinks(overview), cases);
  const rows = [...overview.matchAll(/<article\b[^>]*>[\s\S]*?<\/article>/g)].map(match => match[0]);
  assert.equal(rows.length, cases.length);
  const structure = row => row.replace(/href="[^"]+"/g, '').match(/<[^>]+>/g);
  for (const [index, row] of rows.entries()) {
    assert.deepEqual(structure(row), structure(rows[0]), cases[index]);
    assert.deepEqual(workLinks(row), [cases[index]]);
  }
  assert.match(rows[0], /Current/);
  assert.match(rows.at(-1), /deployment time from 45 to 10 minutes/);
});

test('technical leadership points to the complete project list and names a decision the lead makes', () => {
  const stack = section('stack');
  const leadership = stack.match(/<article>\s*<h3>[^<]*technical leadership<\/h3>[\s\S]*?<\/article>/i)?.[0];
  assert.ok(leadership);
  assert.match(leadership, /href="#work"/);
  assert.deepEqual(workLinks(leadership), []);
  assert.deepEqual(workLinks(section('work')).filter((slug, i, all) => all.indexOf(slug) === i).slice(0, 4), cases);
  assert.match(leadership, /decide when to release/);
  assert.doesNotMatch(leadership, /JPMorgan|45 to 10 minutes/i);
});

test('the stack distinguishes insurance data ingestion from messaging and package migration', () => {
  const stack = section('stack');
  assert.match(stack, /IBM Integration Bus and MQ to Azure Data Factory/);
  assert.match(stack, /Java relay from IBM MQ to Azure Service Bus/);
  assert.match(stack, /Python[^<]*Maven packages to GitHub Packages/);
});
