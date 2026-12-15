// Independent example. A package waits for every dependency to be confirmed.
export function plan(graph, confirmed = [], failed = []) {
  const packages = Object.keys(graph);
  const known = new Set(packages);
  const done = new Set(confirmed);
  const failures = new Set(failed);
  const pending = new Set(packages.filter(name => !done.has(name)));
  const waves = [];
  for (const name of [...done, ...failures]) {
    if (!known.has(name) || (done.has(name) && failures.has(name))) {
      throw new Error('Inconsistent upload state');
    }
  }
  const missing = [...new Set(Object.values(graph).flat().filter(name => !known.has(name)))];
  if (missing.length) return {waves, missing, failed: [], waiting: [...pending]};
  const rejected = [];
  while (pending.size) {
    const batch = [...pending].filter(name => graph[name].every(dep => done.has(dep)));
    if (!batch.length) break;
    waves.push(batch);
    for (const name of batch) {
      pending.delete(name);
      if (failures.has(name)) rejected.push(name);
      else done.add(name);
    }
  }
  return {waves, missing, failed: rejected, waiting: [...pending]};
}

const studio = {Library: [], Tuner: [], Booking: ['Library'], Invoicing: ['Library'],
  Release: ['Booking', 'Invoicing', 'Tuner']};
export function simulateMigration(mode) {
  const graph = {...studio};
  if (mode === 'cycle') graph.Library = ['Booking'];
  if (mode === 'missing') delete graph.Library;
  return plan(graph, mode === 'retry' ? ['Tuner'] : [], mode === 'failed' ? ['Library'] : []);
}

if (typeof document !== 'undefined') {
  const select = document.querySelector('#upload');
  const rows = document.querySelector('#package-waves');
  function addRow(step, items) {
    const row = rows.insertRow();
    const heading = document.createElement('th');
    heading.scope = 'row';
    heading.textContent = step;
    row.append(heading);
    row.insertCell().textContent = items.join(', ');
  }
  function render() {
    const mode = select.value;
    const {waves, missing, failed, waiting} = simulateMigration(mode);
    rows.replaceChildren();
    if (mode === 'retry') addRow('Already sent', ['Tuner']);
    if (missing.length) addRow('Missing', missing);
    waves.forEach((batch, i) => addRow('Round ' + (i + 1),
      batch.map(name => failed.includes(name) ? name + ' (failed)' : name)));
    if (waiting.length) addRow('Waiting', waiting);
    let result = 'Ready to verify';
    let reason = 'Booking and invoicing ran together. The release waited for both.';
    if (missing.length) {
      result = 'Plan incomplete';
      reason = 'The plan refers to a library it never lists. Add the missing package before starting.';
    } else if (failed.length) {
      result = 'Release on hold';
      reason = 'The tuner succeeded. Retry the library and leave the tuner alone.';
    } else if (waiting.length) {
      result = 'Dependency cycle';
      reason = 'Booking needs the library, which now needs Booking. Retrying cannot fix that circular dependency.';
    } else if (mode === 'retry') {
      reason = 'The tuner was already confirmed. Only the library needed a retry before the remaining packages could move.';
    }
    document.querySelector('#package-result').textContent = result;
    document.querySelector('#package-reason').textContent = reason;
  }
  select.addEventListener('change', render);
  render();
  document.querySelector('#package-demo').hidden = false;
}
