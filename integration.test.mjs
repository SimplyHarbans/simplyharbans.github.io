import test from 'node:test';
import assert from 'node:assert/strict';
import {investigate, reconcile, replay} from './ai-engineering/integration.mjs';

const booking = {id:'A', room:'Cedar', version:3, ageMinutes:5};
const ack = {id:'A', room:'Cedar', version:3};
const missing = {complete:true, bookings:[booking], receipts:[], calendar:[]};
const clean = {...missing, receipts:[ack], calendar:[ack]};
const approval = {approved:true, key:'A:v3', room:'Cedar'};

test('equal totals hide a missed booking and two acknowledgements for S5', () => {
  const r = investigate();
  assert.deepEqual([r.status, r.expected, r.receipts, r.matched, r.duplicates, r.entries],
    ['hold', 6, 6, 5, 1, 5]);
  assert.deepEqual(r.rows.map(row => row.id), ['S1','S2','S3','S4','S5','S6']);
  assert.deepEqual(r.rows.map(row => row.receipts), [1,1,1,1,2,0]);
  assert.equal(r.rows[5].state, 'missing');
  assert.ok(r.rows[5].ageMinutes > r.graceMinutes);
  assert.deepEqual(JSON.parse(JSON.stringify(r)), r);
});

test('two deliveries of the approved command produce one new calendar entry', () => {
  const start = investigate();
  for (const n of [1, 2]) {
    const r = investigate('missing', n);
    assert.deepEqual([r.status, r.matched, r.entries, r.receipts, r.duplicates],
      ['clear', 6, 6, 6 + n, n]);
    assert.equal(r.key, 'S6:v1');
    assert.deepEqual(r.rows.slice(0,5), start.rows.slice(0,5));
    assert.equal(r.rows[5].receipts, n);
    assert.equal(r.rows[5].actual, r.rows[5].expected);
  }
  assert.deepEqual(investigate(), start);
});

test('presets isolate a delay, a room conflict and a healthy batch', () => {
  for (const [scenario,status,state,matched] of [
    ['late','wait','waiting',5], ['conflict','review','conflict',5], ['clean','clear','matched',6]
  ]) {
    const r = investigate(scenario);
    assert.deepEqual([r.status,r.rows[5].state,r.matched,r.duplicates], [status,state,matched,0]);
    assert.equal(r.key, null);
    for (const n of [1,2]) assert.throws(() => investigate(scenario,n));
  }
  assert.ok(investigate('late').rows[5].ageMinutes < investigate('late').graceMinutes);
  assert.equal(investigate('conflict').rows[5].actual, 'Birch');
  assert.throws(() => investigate('invalid'));
  for (const n of [null,true,-1,0.5,'1',3,Infinity,NaN]) assert.throws(() => investigate('missing',n));
});

test('only explicitly approved overdue bookings can be retried', () => {
  for (const change of [{approved:false},{approved:'yes'},{key:'A:v2'},{key:'B:v3'},{room:'Birch'}])
    assert.throws(() => replay(missing, {...approval,...change}));
  assert.throws(() => replay(missing));
  assert.throws(() => replay(clean,approval));
  const pending = {...missing, graceMinutes:6};
  assert.equal(reconcile(pending).status, 'wait');
  assert.throws(() => replay(pending,approval));
  assert.equal(reconcile(missing).status, 'hold');
  const once = replay(missing,approval);
  const twice = replay(once,approval);
  assert.deepEqual(twice.calendar, [ack]);
  assert.deepEqual(twice.receipts, [ack,ack]);
  assert.deepEqual(once.receipts, [ack]);
  assert.equal(missing.calendar.length, 0);
});

test('incomplete, contradictory or stale evidence blocks both success and overwrites', () => {
  for (const change of [
    {receipts:[]}, {receipts:[{...ack,ok:false}]}, {calendar:[]},
    {calendar:[ack,ack]}, {calendar:[{...ack,room:'Birch'}]},
    {calendar:[{...ack,version:2}]}, {receipts:[{...ack,version:4}]},
    {receipts:[ack,{...ack,room:'Birch'}]}, {receipts:[ack,{...ack,id:'other'}]},
    {calendar:[ack,{...ack,id:'other'}]}
  ]) {
    const batch = {...clean,...change};
    const before = structuredClone(batch);
    assert.equal(reconcile(batch).status, 'review');
    assert.throws(() => replay(batch,approval));
    assert.deepEqual(batch, before);
  }
});

function* permutations(list) {
  if (!list.length) yield [];
  for (const [i, first] of list.entries())
    for (const rest of permutations(list.filter((_,j) => j !== i))) yield [first,...rest];
}

test('order of source, receipts and read-back cannot change a verdict', () => {
  const bookings = [booking,{...booking,id:'B'}];
  const calendar = [ack,{...ack,id:'B'}];
  for (const extra of [ack,{...ack,version:2}]) {
    const receipts = [...calendar,extra];
    const want = reconcile({bookings,receipts,calendar,complete:true});
    assert.equal(want.status, extra === ack ? 'clear' : 'review');
    assert.equal(want.duplicates, extra === ack ? 1 : 0);
    for (const source of permutations(bookings))
    for (const target of permutations(calendar))
    for (const replies of permutations(receipts))
      assert.deepEqual(reconcile({bookings:source,calendar:target,receipts:replies,complete:true}),want);
  }
});

test('invalid identities, time bounds and nonunique source IDs fail closed', () => {
  for (const change of [
    {bookings:[]}, {bookings:[booking,booking]}, {bookings:[{...booking,ageMinutes:-1}]},
    {graceMinutes:NaN}, {receipts:[{...ack,version:'3'}]}, {receipts:[{...ack,id:''}]},
    {calendar:[{...ack,room:' '}]}, {receipts:null}
  ]) assert.throws(() => reconcile({...clean,...change}));
});
