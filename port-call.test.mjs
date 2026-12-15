import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alternative, assess, bookingReceipt, calls, decision, forecast, initial, transition } from './port-call/planner.mjs';

const step = (state, type, extra = {}) =>
  transition(state, state.version, { type, ...extra }, crypto.randomUUID());
const edit = (state, change) => step(state, 'edit', change);
const first = () => initial(crypto.randomUUID());
const valid = () => edit(first(), { port: 'SEGOT' });
const reviewed = () => step(valid(), 'review');
const commit = (plan, loseReply = false) => step(plan, 'commit', { id: plan.order.id, loseReply });

test('a discharge call on the route cannot add to the forecast', () => {
  const plan = first();
  assert.equal(decision(plan).code, 'discharge');
  assert.equal(alternative(plan).id, 'SEGOT');
  assert.equal(forecast(plan).total, 80);
  assert.throws(() => step(plan, 'review'));
  assert.throws(() => step(plan, 'commit'));
  assert.throws(() => step(plan, 'retry'));
});

for (const evidence of ['missing', 'stale', 'conflict']) {
  test(evidence + ' evidence blocks a nominal loading port and is skipped by the search', () => {
    const hold = edit(valid(), { setting: { rule: 'load', evidence } });
    assert.equal(decision(hold).code, evidence);
    assert.throws(() => step(hold, 'review'));
    assert.equal(forecast(hold).total, 80);
    const origin = edit(hold, { port: 'NOOSL' });
    assert.equal(alternative(origin).id, 'DKAAR');
    const restored = edit(hold, { setting: { rule: 'load', evidence: 'current' } });
    assert.equal(decision(restored).eligible, true);
    assert.equal(forecast(restored).total, 80);
  });
}

test('a notice cannot authorise a different voyage or port, or an unknown operation', () => {
  const d = decision(valid());
  const [notice] = d.evidence;
  for (const change of [{ voyage: 'NS-205' }, { port: 'DKAAR' }, { rule: 'unknown' }]) {
    assert.equal(assess(d.call, 12, [{ ...notice, ...change }]).eligible, false);
  }
  assert.equal(assess(calls[0], 12, [notice]).code, 'missing');
  assert.throws(() => edit(first(), { port: 'OTHER' }));
});

test('whole shipment must fit, including at the exact limit', () => {
  for (const quantity of [0, -1, 1.5, '12', Infinity, 100, NaN]) {
    assert.throws(() => edit(first(), { quantity }));
  }
  assert.equal(alternative(edit(first(), { quantity: 20 })).id, 'SEGOT');
  assert.equal(alternative(edit(first(), { quantity: 21 })).id, 'DKAAR');
  assert.equal(alternative(edit(first(), { quantity: 31 })), undefined);
  assert.throws(() => step(edit(valid(), { quantity: 21 }), 'review'));
});

test('a review is a proposal and cannot survive an edit or stale browser tab', () => {
  const r = reviewed();
  assert.equal(forecast(r).total, 80);
  assert.throws(() => edit(r, { quantity: 8 }));
  assert.throws(() => step(r, 'commit', { id: 'wrong-key' }));
  assert.throws(() => commit({ ...r, quantity: 13 }));
  const cancelled = step(r, 'back');
  assert.equal(cancelled.order, null);
  const changed = edit(cancelled, { quantity: 10 });
  assert.throws(() => transition(changed, r.version, { type: 'commit', id: r.order.id }, 'next'));
  const revised = step(changed, 'review');
  assert.notEqual(revised.order.id, r.order.id);
  assert.equal(forecast(commit(revised)).total, 90);
});

test('commit rechecks both authority and the exact reviewed notice', () => {
  const r = reviewed();
  for (const rule of ['discharge', 'load']) {
    const changed = structuredClone(r);
    changed.settings.SEGOT.rule = rule;
    assert.throws(() => commit(changed));
  }
});

test('lost acknowledgement survives reload and repeated retries return one persisted allocation', () => {
  const pending = commit(reviewed(), true);
  const saved = JSON.parse(JSON.stringify(pending));
  assert.equal(saved.phase, 'pending');
  assert.equal(saved.receipt.after, 60);
  assert.equal(forecast(saved).receipt, null);
  assert.equal(forecast(saved).total, 80);
  assert.throws(() => step(saved, 'retry', { id: 'other' }));
  assert.throws(() => commit(saved));
  let current = saved;
  for (let n = 1; n <= 4; n++) {
    current = step(current, 'retry', { id: saved.order.id });
    assert.equal(current.retries, n);
    const view = forecast(current);
    assert.deepEqual(view.receipt, saved.receipt);
    assert.equal(view.total, 92);
    assert.deepEqual(view.rows.map(row => row.count), [0, 60, 32]);
  }
  const reset = step(current, 'reset');
  assert.equal(forecast(reset).total, 80);
  assert.equal(reset.receipt, null);
  assert.deepEqual(reset.history, []);
  assert.throws(() => transition(reset, current.version, { type: 'retry', id: saved.order.id }, 'next'));
});

test('a mismatched receipt cannot silently change the displayed total', () => {
  const saved = commit(reviewed());
  saved.receipt.quantity++;
  assert.throws(() => forecast(saved));
  assert.throws(() => step(saved, 'retry', { id: saved.order.id }));
});

test('receipt downloads require acknowledgement and preserve the allocation across retries', () => {
  const proposal = reviewed();
  const pending = commit(proposal, true);
  for (const plan of [first(), proposal, pending]) assert.throws(() => bookingReceipt(plan));
  const normal = bookingReceipt(commit(proposal));
  assert.equal(normal.synthetic, true);
  assert.deepEqual([normal.forecastBefore, normal.forecastAfter, normal.retries], [80, 92, 0]);
  const recovered = step(pending, 'retry', {id: proposal.order.id});
  assert.deepEqual(bookingReceipt(recovered), {...normal, retries: 1});
  const repeated = step(recovered, 'retry', {id: proposal.order.id});
  assert.deepEqual(bookingReceipt(repeated), {...normal, retries: 2});
  assert.throws(() => bookingReceipt(step(repeated, 'reset')));
  repeated.receipt.quantity++;
  assert.throws(() => bookingReceipt(repeated));
});

test('recovery refuses to acknowledge a saved request that no longer matches the reviewed plan', () => {
  const pending = commit(reviewed(), true);
  for (const altered of [
    { ...pending, quantity: 13 },
    { ...pending, port: 'DKAAR' },
    { ...pending, settings: { ...pending.settings, SEGOT: { rule: 'load', evidence: 'current' } } },
    { ...pending, order: { ...pending.order, quantity: 22 } }
  ]) {
    assert.throws(() => step(altered, 'retry', { id: pending.order.id }));
    assert.equal(altered.phase, 'pending');
    assert.equal(forecast(altered).receipt, null);
  }
});

test('a confirmed forecast needs the original review and its matching receipt', () => {
  const saved = commit(reviewed());
  for (const altered of [
    { ...saved, order: null },
    { ...saved, receipt: null },
    { ...saved, order: { ...saved.order, quantity: 7 } }
  ]) {
    assert.throws(() => forecast(altered), /Receipt does not match/);
    assert.throws(() => bookingReceipt(altered));
  }
});
