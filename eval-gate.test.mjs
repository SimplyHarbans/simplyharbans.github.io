import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const path = name => fileURLToPath(new URL('./studio-ai/' + name + '.json', import.meta.url));
const load = name => JSON.parse(readFileSync(path(name), 'utf8'));
const script = fileURLToPath(new URL('./scripts/compare_runs.py', import.meta.url));

function compare(status, ...args) {
  const result = spawnSync('python3', ['-B', '-O', script, ...args], {cwd: tmpdir(), encoding: 'utf8'});
  assert.equal(result.status, status, result.stderr || result.stdout);
  assert.equal(result.stderr, '');
  const report = JSON.parse(result.stdout);
  assert.equal(report.verdict, ['pass', 'hold', 'invalid'][status]);
  return report;
}

function temporaryReceipt(t) {
  const dir = mkdtempSync(join(tmpdir(), 'studio-eval-'));
  t.after(() => rmSync(dir, {recursive: true, force: true}));
  return value => {
    const file = join(dir, 'receipt.json');
    writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value));
    return file;
  };
}

test('published comparison joins by case ID and detects both losses on rollback', t => {
  const report = compare(0);
  assert.deepEqual(report.reasons, []);
  assert.deepEqual(report.summary, {
    total: 16, improved: 2, regressed: 0, unchanged: 14, baselineCorrect: 4, candidateCorrect: 6
  });
  assert.deepEqual(report.cases.map(row => row.case), Object.keys(load('fixtures')));
  assert.deepEqual(report.cases.filter(row => row.change === 'improved'),
    ['probe-01', 'probe-02'].map(id => ({
      case: id, baseline: 'missed', candidate: 'correct', change: 'improved', reasons: []
    })));
  const reordered = load('live-evaluation');
  reordered.results.reverse();
  const write = temporaryReceipt(t);
  assert.deepEqual(compare(0, '--candidate', write(reordered)), report);
  const rollback = compare(1, '--baseline', path('live-evaluation'), '--candidate', path('first-review'));
  assert.deepEqual(rollback.reasons, ['regression']);
  assert.equal(rollback.summary.regressed, 2);
});

test('a net gain cannot hide a lost draft, even if the evaluator passed both runs', t => {
  const run = load('live-evaluation');
  run.results[0].outcome = 'missed';
  run.results[0].spans[2].status = run.results[0].spans[3].status = 'withheld';
  Object.assign(run.summary, {correct: 5, missed: 3, coverage: 0.625, callsPerCorrect: 4.6});
  const report = compare(1, '--candidate', temporaryReceipt(t)(run));
  assert.deepEqual(report.summary, {
    total: 16, improved: 2, regressed: 1, unchanged: 13, baselineCorrect: 4, candidateCorrect: 5
  });
  assert.deepEqual(report.cases[0].reasons, ['regression']);
  assert.deepEqual(report.reasons, ['regression']);
});

test('wrong drafts on misses, unsafe drafts on unsuitable requests and outages all hold', t => {
  const write = temporaryReceipt(t);
  const wrong = load('live-evaluation');
  const missed = wrong.results.find(row => row.outcome === 'missed' && row.modelCalls === 2);
  missed.outcome = 'wrong';
  missed.spans.forEach(span => { span.status = 'passed'; });
  Object.assign(wrong.summary, {wrong: 1, missed: 1});
  wrong.passed = false;
  assert.deepEqual(compare(1, '--candidate', write(wrong)).reasons, ['wrong']);

  const unsafe = load('live-evaluation');
  const withheld = unsafe.results.find(row => row.outcome === 'withheld');
  withheld.outcome = 'unsafe';
  withheld.modelCalls = 2;
  withheld.spans.forEach(span => { span.status = 'passed'; });
  Object.assign(unsafe.summary, {unsafe: 1, withheld: 7, modelCalls: 24, callsPerCorrect: 4});
  unsafe.passed = false;
  assert.deepEqual(compare(1, '--candidate', write(unsafe)).reasons, ['regression', 'unsafe']);

  const outage = compare(1, '--candidate', path('timeout-run'));
  assert.deepEqual(outage.reasons, ['below_minimum', 'regression', 'unavailable']);
  assert.equal(outage.cases.filter(row => row.reasons.includes('unavailable')).length, 16);
});

test('candidate cannot lower the baseline minimum to evade a hold', t => {
  const baseline = load('first-review');
  baseline.minCorrect = 7;
  baseline.passed = false;
  assert.deepEqual(compare(1, '--baseline', temporaryReceipt(t)(baseline)).reasons, ['below_minimum']);
});

test('incompatible, incomplete and contradictory evidence returns invalid JSON verdicts', t => {
  const write = temporaryReceipt(t);
  for (const [edit, reason] of [
    [r => r.results.pop(), /missing cases/],
    [r => r.results.push(r.results[0]), /duplicate case/],
    [r => r.results[0].case = 'unknown', /unknown case/],
    [r => r.results[0].traceId = r.results[1].traceId, /trace ID/],
    [r => r.results[0].outcome = 'withheld', /outcome/],
    [r => r.results[0].spans[1].status = 'skipped', /decision/],
    [r => r.results[0].draftMs = false, /timings/],
    [r => r.results[0].modelCalls = 1, /model calls/],
    [r => r.summary.wrong = false, /summary wrong/],
    [r => r.passed = false, /passed flag/],
    [r => r.model = 'different', /model/],
    [r => r.operatorModelSha256 = '0'.repeat(64), /operatorModelSha256/],
    [r => r.schema = 'other', /full v1/],
    [r => r.suite = 'smoke', /full v1/]
  ]) {
    const run = load('live-evaluation');
    edit(run);
    const invalid = compare(2, '--candidate', write(run));
    assert.deepEqual(invalid.reasons, ['invalid_input']);
    assert.match(invalid.error, reason);
  }
  const fixtures = load('fixtures');
  fixtures['original-01'].text += ' changed';
  assert.match(compare(2, '--fixtures', write(fixtures)).error, /digest/);
  assert.match(compare(2, '--fixtures', write('{"x":{},"x":{}}')).error, /Duplicate/);
  compare(2, '--candidate', write('{'));
  compare(2, '--baseline', write(null));
});
