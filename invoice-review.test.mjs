import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {study} from './engineering/invoice-review.mjs';
const read = file => readFileSync(file, 'utf8');
const pilot = JSON.parse(read('pilot-report.json'));

test('only the agreed pair passes, and only three pairs link to matching recorded evidence', () => {
  assert.deepEqual(pilot, JSON.parse(read('studio-workspace/source/shared/pilot-report.json')));
  const {compare} = study(pilot);
  for (const [order, bill, agree, difference, ok, recorded] of [
    ['agreed','agreed',true,0,true,'original'],
    ['old','old',true,-21000,false,'stale'],
    ['agreed','extra',false,1,false,'invoice'],
    ['old','agreed',false,0,false,null],
    ['agreed','old',false,-21000,false,null],
    ['old','extra',false,1,false,null]
  ]) {
    const actual = compare(order, bill);
    assert.deepEqual([actual.agree,actual.difference,actual.ok,actual.recorded], [agree,difference,ok,recorded]);
  }
  assert.throws(() => compare('agreed', 'constructor'), RangeError);
  assert.deepEqual(pilot, JSON.parse(read('pilot-report.json')));
});

test('the price exercise refuses an inconsistent booking or approval history', () => {
  for (const corrupt of [
    r => r.events.reverse(),
    r => r.bookings[0].room = 'Birch',
    r => r.invoices[0].amount_minor++,
    r => r.events.findLast(e => e.type === 'approved').amount_minor--,
    r => r.bookings.push({...r.bookings[0]}),
  ]) {
    const copy = structuredClone(pilot);
    corrupt(copy);
    assert.throws(() => study(copy));
  }
});

test('English billing examples use explicit NOK prices, including the generated study and compiled panel', () => {
  for (const path of ['engineering/index.html','decision-study/index.html','studio-workspace/index.html',
    'desk/app.mjs','studio-workspace/source/angular/src/panel.html','studio-workspace/invoice/main.js']) {
    const copy = read(path).replace(/\\u00f8/ig,'ø');
    assert.doesNotMatch(copy, /(?:^|[\s-])øre\b/iu, path);
    assert.match(copy, /NOK 0\.01/, path);
  }
});
