import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {copyFileSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {dispatch} from './port-call/dispatch.mjs';
import {scenarioDocument, changedShipments, changesCSV} from './port-call/manifest.mjs';

const script = fileURLToPath(new URL('./port-call/verify_manifest.py', import.meta.url));
const example = () => structuredClone(scenarioDocument(dispatch('clear', 'orders'), 'B2'));

function verify(status, data, args = ['-'], verifier = script) {
  const input = typeof data === 'string' ? data : JSON.stringify(data);
  // Exercise the standalone copy under optimisation, where Python removes assertions.
  const flags = verifier === script ? ['-I', '-B'] : ['-I', '-B', '-O'];
  const run = spawnSync('python3', [...flags, verifier, ...args], {input, encoding: 'utf8', cwd: tmpdir()});
  assert.equal(run.status, status, run.stderr || run.stdout);
  assert.equal(run.stderr, '');
  const report = JSON.parse(run.stdout);
  assert.equal(report.verdict, ['verified', 'hold', 'invalid'][status]);
  return report;
}

test('display rows and CSV retain the chosen priority even when two requests have the same effect', () => {
  const machinery = example();
  const textiles = scenarioDocument(dispatch('clear', 'orders'), 'F6');
  assert.deepEqual(machinery.review, textiles.review);
  const changes = [
    ['A1', 'Paper', 12, 'Gothenburg', 'Aarhus', 'Move pickup'],
    ['B2', 'Machinery', 20, 'Waitlist', 'Gothenburg', 'Load'],
    ['C3', 'Glass', 18, 'Aarhus', 'Waitlist', 'Defer'],
    ['D4', 'Timber', 8, 'Gothenburg', 'Waitlist', 'Defer'],
    ['F6', 'Textiles', 6, 'Waitlist', 'Aarhus', 'Load']
  ];
  for (const [doc, priority] of [[machinery, 'B2'], [textiles, 'F6']]) {
    assert.deepEqual(changedShipments(doc), changes.map(([id, name, units, from, to, action]) =>
      ({id, name, units, from, to, action})));
    assert.equal(changesCSV(doc), [
      '"Simulation","Voyage","Goal","Incident","Priority","Shipment","Cargo","Containers","Optimised","Proposed","Action"',
      ...changes.map(row => `"Fictional","NS-204","orders","clear","${priority}","${row.join('","')}"`),
      ''
    ].join('\r\n'));
  }
  machinery.lots[0].name = 'Paper, "sample"';
  assert.ok(changesCSV(machinery).includes('"Paper, ""sample"""'));
});

test('an independent request catches a changed priority even when every assignment is identical', () => {
  const machinery = example();
  const textiles = scenarioDocument(dispatch('clear', 'orders'), 'F6');
  assert.deepEqual(textiles, {...machinery, priority: 'F6'});
  const recorded = verify(0, textiles);
  assert.equal(recorded.priority, 'F6');
  assert.deepEqual(verify(0, textiles, ['--expect-priority', 'F6', '-']), recorded);
  assert.deepEqual(verify(1, textiles, ['-', '--expect-priority', 'B2']),
    {verdict: 'hold', mismatches: ['priority']});
  assert.match(verify(2, textiles, ['-', '--expect-priority', 'X9']).error, /expect-priority/);
  verify(2, textiles, ['--expect-priority', 'B2', '-', '--expect-priority', 'F6']);
});

test('blocked requests have no change rows or CSV and assigned cargo cannot be selected', () => {
  const result = dispatch('withdraw', 'orders');
  const doc = scenarioDocument(result, 'B2');
  assert.deepEqual(changedShipments(doc), []);
  assert.throws(() => changesCSV(doc), /blocked/);
  for (const id of ['A1', 'unknown', undefined]) {
    assert.throws(() => scenarioDocument(result, id), /waitlisted/);
  }
});

test('every selectable priority verifies offline, including all eight blocked requests', () => {
  let total = 0, blocked = 0;
  for (const incident of ['clear', 'withdraw', 'conflict', 'late']) {
    for (const objective of ['orders', 'volume']) {
      const result = dispatch(incident, objective);
      const before = structuredClone(result);
      for (const {id: priority, alternative} of result.waitlist) {
        const doc = scenarioDocument(result, priority);
        assert.deepEqual(verify(0, doc), {
          verdict: 'verified', incident, objective, priority, assignmentsChecked: 729, review: doc.review
        });
        if (!alternative) {
          assert.deepEqual(doc.review, {status: 'blocked', changes: []});
          blocked++;
        }
        total++;
      }
      assert.deepEqual(result, before);
    }
  }
  assert.deepEqual([total, blocked], [25, 8]);
});

test('the standalone file verifies the five changes hidden by identical totals', t => {
  const dir = mkdtempSync(join(tmpdir(), 'cargo-'));
  t.after(() => rmSync(dir, {recursive: true, force: true}));
  const verifier = join(dir, 'verify_manifest.py');
  const file = join(dir, 'cargo plan.json');
  copyFileSync(script, verifier);
  const doc = example();
  writeFileSync(file, JSON.stringify(doc, null, 2));
  assert.deepEqual(verify(0, '', [file, '--expect-priority', 'B2'], verifier).review, {status: 'feasible', changes: [
    {id: 'A1', before: 1, after: 2},
    {id: 'B2', before: -1, after: 1},
    {id: 'C3', before: 2, after: -1},
    {id: 'D4', before: 1, after: -1},
    {id: 'F6', before: -1, after: 2}
  ]});
  doc.plan = doc.waitlist[0].alternative;
  writeFileSync(file, JSON.stringify(doc));
  assert.deepEqual(verify(1, '', [file], verifier).mismatches, [0, 1, 2, 3, 5].map(i => `plan.assignment[${i}]`));
});

test('inconsistent evidence holds, even in an unselected alternative', () => {
  for (const [field, edit] of [
    ['voyage', d => d.voyage = 'NS-205'],
    ['ports[0]', d => d.ports.reverse()],
    ['lots[1].ports', d => d.lots[1].ports.push(2)],
    ['lots[2].units', d => d.lots[2].units--],
    ['capacity[2]', d => d.capacity[2]++],
    ['loadable[0]', d => d.loadable[0] = 40],
    ['checks[0][0]', d => d.checks[0][0] = 'Eligible'],
    ['first.volume', d => d.first.volume--],
    ['states', d => d.states++],
    ['plan.orders', d => d.plan.orders++],
    ['waitlist[0].alternative', d => d.waitlist[0].alternative = null],
    ['waitlist[1].alternative.assignment[1]', d => d.waitlist[1].alternative = d.plan],
    ['waitlist', d => d.waitlist.pop()],
    ['review.changes', d => d.review.changes.pop()],
    ['review.changes[0].id', d => d.review.changes.reverse()],
    ['review.changes[1].before', d => d.review.changes[1].before = 2],
    ['review.status', d => d.review.status = 'blocked'],
    ['legend', d => d.legend = 'Booked']
  ]) {
    const doc = example();
    edit(doc);
    assert.ok(verify(1, doc).mismatches.includes(field), field);
  }
});

test('a conflicting notice cannot be overruled by a plausible plan or a changed permission', () => {
  const doc = structuredClone(scenarioDocument(dispatch('conflict', 'orders'), 'C3'));
  doc.waitlist.find(item => item.id === 'C3').alternative = example().plan;
  doc.review.status = 'feasible';
  doc.loadable[2] = doc.capacity[2];
  doc.checks[2][2] = 'Eligible';
  assert.deepEqual(verify(1, doc).mismatches,
    ['loadable[2]', 'checks[2][2]', 'waitlist[1].alternative', 'review.status']);
});

test('v1, invalid selectors, ambiguous JSON and wrong types are invalid inputs', () => {
  const {priority, review, ...v1} = example();
  v1.schema = 'port-call.what-if.v1';
  assert.match(verify(2, v1).error, /re-export/i);
  const raw = JSON.stringify(example());
  const duplicate = raw.replace('"before":1', '"before":2,"before":1');
  assert.match(verify(2, duplicate).error, /duplicate/i);
  for (const bad of ['{', null, [], raw.replace('"before":1', '"before":NaN'),
    raw.replace('"before":1', '"before":1.0')]) verify(2, bad);
  for (const edit of [
    d => delete d.priority, d => delete d.review, d => d.plan.extra = 'approved',
    d => d.priority = 'A1', d => d.priority = 'unknown', d => d.incident = ['clear'],
    d => d.objective = 'profit', d => d.plan.assignment[0] = true, d => d.loadable[0] = false,
    d => d.review.changes[0].before = true, d => d.waitlist[0].alternative = []
  ]) {
    const doc = example();
    edit(doc);
    verify(2, doc);
  }
});
