// Only integer minor units enter the reconciliation. Keep deliveries for evidence,
// but use one row per source event for comparisons and totals.
const token = /^[A-Z0-9-]{1,32}$/;
const currencies = new Set(['NOK', 'EUR', 'USD']);
const fields = new Set(['id', 'ref', 'currency', 'minor']);

function source(rows, side) {
  if (!Array.isArray(rows) || rows.length > 200 || (!rows.length && side === 'statement')) {
    throw new RangeError('Invalid ' + side + ' length');
  }
  const unique = new Map();
  const deliveries = [];
  for (const row of rows) {
    const keys = row && typeof row === 'object' && !Array.isArray(row) ? Object.keys(row) : [];
    if (keys.length !== fields.size || !keys.every(key => fields.has(key))) {
      throw new TypeError('Invalid ' + side + ' fields');
    }
    const {id, ref, currency, minor} = row;
    if (typeof id !== 'string' || !token.test(id) || typeof ref !== 'string' || !token.test(ref) ||
        !currencies.has(currency) || !Number.isSafeInteger(minor) || minor < 1 || minor > 1_000_000_000) {
      throw new TypeError('Invalid ' + side + ' row');
    }
    const previous = unique.get(id);
    if (previous && (previous.ref !== ref || previous.currency !== currency || previous.minor !== minor)) {
      throw new Error('Conflicting ' + side + ' event ' + id);
    }
    const copy = Object.freeze({id, ref, currency, minor});
    deliveries.push(copy);
    unique.set(id, copy);
  }
  return {deliveries: Object.freeze(deliveries), entries: Object.freeze([...unique.values()])};
}

function classify(statement, ledger) {
  if (statement.length > 1 || ledger.length > 1) return 'DUPLICATE';
  if (!statement.length) return 'UNEXPECTED';
  if (!ledger.length) return 'MISSING';
  if (statement[0].currency !== ledger[0].currency) return 'CURRENCY';
  if (statement[0].minor !== ledger[0].minor) return 'AMOUNT';
  return 'MATCH';
}

function inspect(statement, ledger) {
  const left = source(statement, 'statement');
  const right = source(ledger, 'ledger');
  const refs = new Set([...left.entries, ...right.entries].map(row => row.ref));
  // Default string sort agrees with ASCII for the allowed alphabet.
  const lines = [...refs].sort().map(ref => {
    const a = Object.freeze(left.entries.filter(row => row.ref === ref));
    const b = Object.freeze(right.entries.filter(row => row.ref === ref));
    return Object.freeze({ref, code: classify(a, b), statement: a, ledger: b});
  });
  const findings = lines.map(({ref, code}) => Object.freeze({ref, code}));
  const exceptions = lines.filter(line => line.code !== 'MATCH');
  const evidence = Object.freeze({
    schema: 'clearing-desk/v1',
    statement: left.deliveries,
    ledger: right.deliveries,
    decision: exceptions.length ? 'HOLD' : 'READY',
    findings: Object.freeze(findings)
  });
  return Object.freeze({
    evidence, lines: Object.freeze(lines), exceptions: Object.freeze(exceptions),
    statement: left.entries, ledger: right.entries
  });
}

export function reconcile(statement, ledger) {
  return inspect(statement, ledger).evidence;
}

// Count each event once even when a caller passes raw deliveries from an export.
// A side of a single reference can be empty.
export function totals(rows) {
  const result = {};
  for (const {currency, minor} of source(rows, 'input').entries) {
    result[currency] = (result[currency] ?? 0) + minor;
  }
  return result;
}

// A null difference means there is no single comparable currency.
export function difference({statement, ledger}) {
  const a = totals(statement);
  const b = totals(ledger);
  const keys = Object.keys(a);
  return keys.length === 1 && Object.keys(b).length === 1 && Object.hasOwn(b, keys[0])
    ? a[keys[0]] - b[keys[0]] : null;
}

export const scenarios = Object.freeze({
  offset: 'Offsetting errors',
  replay: 'Retry · same event',
  duplicate: 'Duplicate posting',
  missing: 'Missing & unexpected',
  currency: 'Currency mismatch',
  clean: 'Clean batch'
});

function fixture(name, corrected = false) {
  if (typeof name !== 'string' || !Object.hasOwn(scenarios, name)) throw new RangeError('Unknown scenario');
  const statement = [265000, 140000, 520000, 323000].map((minor, i) => ({
    id: 'S-' + (1041 + i), ref: 'RF-' + (1041 + i), currency: 'NOK', minor
  }));
  const ledger = statement.map((row, i) => ({...row, id: 'L-' + (1041 + i)}));
  switch (name) {
    case 'offset':
      ledger[0].minor -= 30000;
      ledger[1].minor += 30000;
      break;
    case 'replay':
      ledger.push({...ledger[0]});
      break;
    case 'duplicate':
      ledger.push({...ledger[0], id: 'L-2041'});
      break;
    case 'missing':
      ledger[1].ref = 'RF-1045';
      break;
    case 'currency':
      ledger[0].currency = 'EUR';
      break;
  }

  // Simulate a new, complete file from the source. Replacements get new
  // event IDs, unchanged entries retain theirs. Never patch a prior receipt.
  if (corrected) {
    const replacements = statement.map((row, i) => {
      const old = ledger[i];
      return old.ref === row.ref && old.currency === row.currency && old.minor === row.minor
        ? old : {...row, id: 'L-' + (3041 + i)};
    });
    return inspect(statement, replacements);
  }
  return inspect(statement, ledger);
}

// A session is append-only in memory. A snapshot decision is a fact about
// the data. Authority to close additionally depends on this run's reviews.
export class ClearingDesk {
  #snapshot;
  #scenario;
  #run = 0;
  #revision;
  #requested = new Set();
  #reviewed = new Set();
  #closed;
  #audit = [];

  constructor(name = 'offset') { this.start(name); }

  get snapshot() { return this.#snapshot; }
  get scenario() { return this.#scenario; }
  get revision() { return this.#revision; }
  get closed() { return this.#closed; }
  get audit() { return this.#audit.slice(); }
  get reviewed() { return this.#reviewed.size; }
  get requested() { return this.#requested.size; }
  hasRequest(ref) { return this.#requested.has(ref); }
  hasReview(ref) { return this.#reviewed.has(ref); }

  get canReceive() {
    return !this.closed && this.requested > 0 && this.requested === this.snapshot.exceptions.length;
  }

  get canClose() {
    return !this.closed && this.snapshot.evidence.decision === 'READY' &&
      this.reviewed === this.snapshot.lines.length;
  }

  #log(action, ref = null, evidence = null) {
    this.#audit.push(Object.freeze({
      run: this.#run, scenario: this.scenario, revision: this.revision, action, ref, evidence
    }));
  }

  #load(snapshot, revision) {
    this.#snapshot = snapshot;
    this.#revision = revision;
    this.#closed = false;
    this.#reviewed.clear();
    this.#requested.clear();
    this.#log('received', null, snapshot.evidence);
  }

  start(name) {
    const initial = fixture(name);
    this.#run++;
    this.#scenario = name;
    this.#load(initial, 1);
  }

  request(ref) {
    if (this.closed || this.hasRequest(ref) || !this.snapshot.exceptions.some(line => line.ref === ref)) {
      throw new Error('Choose an outstanding exception');
    }
    this.#requested.add(ref);
    this.#log('requested', ref);
  }

  receive() {
    if (!this.canReceive) throw new Error('Request all corrections first');
    this.#load(fixture(this.scenario, true), this.revision + 1);
  }

  confirm(ref) {
    if (this.closed || this.hasReview(ref) ||
        !this.snapshot.lines.some(line => line.ref === ref && line.code === 'MATCH')) {
      throw new Error('Choose an unreviewed match');
    }
    this.#reviewed.add(ref);
    this.#log('confirmed', ref);
  }

  close() {
    if (!this.canClose) throw new Error('Every reference must match and be reviewed');
    this.#closed = true;
    this.#log('closed');
  }
}
