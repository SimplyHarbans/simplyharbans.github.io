import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {ClearingDesk, difference, reconcile, scenarios, totals} from './banking/engine.mjs';

const row = (id, ref = 'R-1', minor = 100, currency = 'NOK') => ({id, ref, currency, minor});
const a = row('A');
const b = row('B');
const codes = snapshot => snapshot.evidence.findings.map(f => f.code);
const confirms = desk => desk.snapshot.lines.forEach(line => desk.confirm(line.ref));

test('the balanced batch hides two opposing NOK 300 errors', () => {
  const desk = new ClearingDesk();
  const snap = desk.snapshot;
  assert.deepEqual(snap.statement.map(r => r.minor), [265000, 140000, 520000, 323000]);
  assert.deepEqual(snap.ledger.map(r => r.minor), [235000, 170000, 520000, 323000]);
  assert.deepEqual(totals(snap.statement), {NOK: 1248000});
  assert.deepEqual(totals(snap.ledger), {NOK: 1248000});
  assert.equal(difference(snap), 0);
  assert.deepEqual(snap.lines.map(difference), [30000, -30000, 0, 0]);
  assert.deepEqual(codes(snap), ['AMOUNT', 'AMOUNT', 'MATCH', 'MATCH']);
  assert.equal(snap.evidence.decision, 'HOLD');
  assert.throws(() => desk.close());
});

test('evidence is exactly v1, preserves deliveries and sorts the union in ASCII order', () => {
  const statement = [row('Y', 'R2'), row('D', 'R10'), row('A', 'R-2'), row('X', 'R2')];
  const ledger = [row('Z', 'R2'), row('Z', 'R2'), row('D', '0'), row('A', 'R-2')];
  const findings = [
    {ref: '0', code: 'UNEXPECTED'}, {ref: 'R-2', code: 'MATCH'},
    {ref: 'R10', code: 'MISSING'}, {ref: 'R2', code: 'DUPLICATE'}
  ];
  const evidence = reconcile(statement, ledger);
  assert.deepEqual(JSON.parse(JSON.stringify(evidence)), {
    schema: 'clearing-desk/v1', statement, ledger, decision: 'HOLD', findings
  });
  assert.deepEqual(reconcile(statement.reverse(), ledger.reverse()).findings, findings);
  statement[0].minor = 1;
  assert.equal(evidence.statement.at(-1).minor, 100);
});

test('IDs are local to each side. Retries count once while distinct IDs count twice', () => {
  const same = {...a};
  assert.deepEqual(reconcile([a, same], [same, a]).findings, [{ref: 'R-1', code: 'MATCH'}]);
  assert.equal(reconcile([a], [{...a, minor: 1}]).findings[0].code, 'AMOUNT');
  const retry = new ClearingDesk('replay').snapshot;
  const duplicate = new ClearingDesk('duplicate').snapshot;
  assert.equal(retry.evidence.ledger.length, 5);
  assert.equal(retry.ledger.length, 4);
  assert.equal(retry.evidence.decision, 'READY');
  assert.equal(difference(retry), 0);
  assert.equal(duplicate.ledger.length, 5);
  assert.equal(difference(duplicate), -265000);
  assert.equal(duplicate.lines[0].ledger.length, 2);
  assert.equal(duplicate.lines[0].code, 'DUPLICATE');
});

test('raw receipts produce the same totals as the desk without counting retries twice', () => {
  const retry = new ClearingDesk('replay').snapshot;
  assert.equal(difference(retry.evidence), 0);
  assert.deepEqual(totals(retry.evidence.ledger), {NOK: 1248000});
  const duplicate = new ClearingDesk('duplicate').snapshot;
  assert.equal(difference(duplicate.evidence), -265000);
  assert.deepEqual(totals([a, a, b]), {NOK: 200});
  assert.throws(() => totals([a, {...a, minor: 1}]), /Conflicting/);
});

test('conflicting delivery IDs on either side reject the whole snapshot', () => {
  for (const update of [{minor: 101}, {ref: 'R2'}, {currency: 'USD'}]) {
    const conflict = [a, {...a, ...update}];
    assert.throws(() => reconcile(conflict, [b]), /Conflicting statement/);
    assert.throws(() => reconcile([b], conflict), /Conflicting ledger/);
  }
});

test('first applicable rule wins even with several defects on one reference', () => {
  const c = row('C', 'R-1', 99, 'EUR');
  const other = row('Y', 'Z');
  for (const [left, right, expected] of [
    [[a, b], [], 'DUPLICATE'], [[other], [a, b], 'DUPLICATE'],
    [[a, b], [c], 'DUPLICATE'], [[a], [c, b], 'DUPLICATE'],
    [[a, b], [b, c], 'DUPLICATE'], [[other], [a], 'UNEXPECTED'],
    [[a], [], 'MISSING'], [[a], [c], 'CURRENCY'],
    [[a], [{...b, minor: 1}], 'AMOUNT'], [[a], [b], 'MATCH']
  ]) {
    assert.deepEqual(reconcile(left, right).findings[0], {ref: 'R-1', code: expected});
  }
});

test('empty ledger, maximum lengths, IDs and amount bounds', () => {
  const big = Array.from({length: 200}, (_, i) => row('A' + i, 'R' + i, 1_000_000_000, 'USD'));
  const min = row('-', 'Z'.repeat(32), 1);
  assert.equal(reconcile([min], []).decision, 'HOLD');
  assert.equal(reconcile(big, big).decision, 'READY');
  assert.deepEqual(totals(big), {USD: 200_000_000_000});
  assert.throws(() => reconcile([], []));
  assert.throws(() => reconcile([...big, big[0]], big));
  assert.throws(() => reconcile(big, [...big, big[0]]));
  assert.throws(() => reconcile(null, []));
  assert.throws(() => reconcile([min], {}));
});

test('malformed fields fail closed before comparison or export', () => {
  const bad = [null, [], {}, {...a, extra: ''}, {id: 'A', ref: 'R1', minor: 1}];
  // A single comma-containing key must never stand in for inherited fields.
  bad.push(Object.assign(Object.create(a), {'currency,id,minor,ref': 1}));
  for (const key of ['id', 'ref']) {
    for (const value of ['', 'A'.repeat(33), 'lower', 'A_B', 'A\n', 'Å', 'A B', 2, null]) {
      bad.push({...a, [key]: value});
    }
  }
  for (const minor of [true, false, null, '10', 0, -1, 1.01, NaN, Infinity, 1_000_000_001]) {
    bad.push({...a, minor});
  }
  for (const currency of ['nok', 'CAD', '', 1, 'NOK ']) bad.push({...a, currency});
  for (const item of bad) {
    assert.throws(() => reconcile([item], [b]), TypeError);
    assert.throws(() => reconcile([b], [item]), TypeError);
  }
});

test('no FX conversion and no silent pairing of orphaned entries', () => {
  const currency = new ClearingDesk('currency').snapshot;
  assert.deepEqual(totals(currency.ledger), {NOK: 983000, EUR: 265000});
  assert.equal(difference(currency), null);
  assert.equal(difference(currency.lines[0]), null);
  assert.deepEqual(codes(currency), ['CURRENCY', 'MATCH', 'MATCH', 'MATCH']);
  const missing = new ClearingDesk('missing').snapshot;
  assert.equal(difference(missing), 0);
  assert.deepEqual(codes(missing), ['MATCH', 'MISSING', 'MATCH', 'MATCH', 'UNEXPECTED']);
  assert.equal(difference(missing.exceptions[0]), null);
});

test('requests do not edit evidence. A new receipt revokes all reviews', () => {
  const desk = new ClearingDesk();
  const first = desk.snapshot;
  const before = JSON.stringify(first.evidence);
  desk.confirm('RF-1043');
  assert.throws(() => desk.confirm('RF-1043'));
  assert.throws(() => desk.confirm('RF-1041'));
  assert.throws(() => desk.request('RF-1043'));
  assert.throws(() => desk.request('BAD'));
  desk.request('RF-1042');
  assert.throws(() => desk.request('RF-1042'));
  assert.throws(() => desk.receive());
  desk.request('RF-1041');
  assert.equal(desk.canReceive, true);
  assert.equal(desk.snapshot, first);
  assert.throws(() => desk.close());
  desk.receive();
  assert.equal(desk.revision, 2);
  assert.equal(desk.snapshot.evidence.decision, 'READY');
  assert.equal(desk.reviewed, 0);
  assert.equal(desk.requested, 0);
  assert.throws(() => desk.close());
  assert.throws(() => desk.receive());
  assert.notEqual(desk.snapshot.ledger[0].id, first.ledger[0].id);
  assert.throws(() => { first.evidence.ledger[0].minor = 1; });
  assert.equal(JSON.stringify(desk.audit[0].evidence), before);
  assert.deepEqual(desk.audit.map(e => e.action), ['received', 'confirmed', 'requested', 'requested', 'received']);
});

test('all six runs require individual review, close exactly once and invalidate old decisions', () => {
  const desk = new ClearingDesk();
  assert.deepEqual(Object.keys(scenarios), ['offset', 'replay', 'duplicate', 'missing', 'currency', 'clean']);
  for (const scenario of Object.keys(scenarios)) {
    desk.start(scenario);
    assert.equal(desk.scenario, scenario);
    assert.equal(desk.revision, 1);
    assert.equal(desk.closed, false);
    assert.equal(desk.reviewed, 0);
    assert.throws(() => desk.close());
    const n = desk.snapshot.exceptions.length;
    for (const {ref} of desk.snapshot.exceptions) desk.request(ref);
    if (n) desk.receive();
    assert.equal(desk.snapshot.evidence.decision, 'READY');
    assert.equal(desk.snapshot.lines.length, 4);
    for (const {ref} of desk.snapshot.lines) {
      assert.throws(() => desk.close());
      desk.confirm(ref);
    }
    assert.equal(desk.canClose, true);
    desk.close();
    assert.equal(desk.closed, true);
    assert.equal(desk.canClose, false);
    assert.throws(() => desk.close());
    assert.throws(() => desk.confirm('RF-1041'));
    assert.equal(desk.audit.at(-1).action, 'closed');
  }
});

test('a restart or change discards pending requests and uncommitted approvals', () => {
  const desk = new ClearingDesk('duplicate');
  desk.request('RF-1041');
  desk.start('duplicate');
  assert.throws(() => desk.receive());
  desk.start('clean');
  confirms(desk);
  assert.equal(desk.canClose, true);
  desk.start('replay');
  assert.equal(desk.canClose, false);
  assert.throws(() => desk.close());
  for (const invalid of ['unknown', ['offset'], {toString: () => 'currency'}]) {
    assert.throws(() => desk.start(invalid), RangeError);
  }
  assert.equal(desk.scenario, 'replay');
  assert.ok(desk.audit.length > 1);
  desk.audit.pop();
  assert.equal(desk.audit.at(-1).scenario, 'replay');
});

test('the independent Python CLI checks every JS receipt and rejects stale findings', t => {
  const dir = mkdtempSync(join(tmpdir(), 'clearing-desk-'));
  t.after(() => rmSync(dir, {recursive: true, force: true}));
  const path = join(dir, 'receipt.json');
  const verifier = fileURLToPath(new URL('./banking/verify.py', import.meta.url));
  function check(evidence) {
    writeFileSync(path, JSON.stringify(evidence));
    return spawnSync('python3', ['-B', verifier, path], {encoding: 'utf8', timeout: 5000});
  }

  for (const scenario of Object.keys(scenarios)) {
    const desk = new ClearingDesk(scenario);
    for (const line of desk.snapshot.exceptions) desk.request(line.ref);
    if (desk.canReceive) desk.receive();
    for (const {evidence} of desk.audit) {
      if (!evidence) continue;
      const result = check(evidence);
      assert.equal(result.status, 0, scenario + ' ' + (result.error ?? result.stderr));
      assert.equal(result.stdout.trim(), 'OK: ' + evidence.decision);
    }

    // Change one unique ledger entry in the READY receipt. The JS findings
    // and decision are unchanged, so a checker trusting either would pass.
    const changed = structuredClone(desk.snapshot.evidence);
    changed.ledger[1].minor++;
    const rejected = check(changed);
    assert.equal(rejected.status, 1, scenario);
    assert.match(rejected.stderr, /findings disagree/);
  }
});
