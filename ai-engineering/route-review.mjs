import {reviewRoutes, simulateRecovery} from './routes.mjs?v=2';

const get = id => document.getElementById(id);
const panel = get('route-panel');
const keys = [...panel.querySelectorAll('input[name="route-key"]')];
const recovery = get('route-recovery');
const writers = [...recovery.querySelectorAll('input[name="route-writer"]')];
const params = new URLSearchParams(location.search);
let order = params.get('first') === 'west' ? 'west' : 'north';
const selected = keys.find(radio => radio.value === params.get('key'));
if (selected) selected.checked = true;
const initialWriter = writers.find(radio => radio.value === params.get('writer'));
if (initialWriter && selected?.value === 'route') initialWriter.checked = true;

function clock(minute) {
  return Math.floor(minute / 60) + ':' + String(minute % 60).padStart(2, '0');
}

function showRecovery() {
  const writer = writers.find(radio => radio.checked).value;
  const {before, update, after, lost} = simulateRecovery({order, writer});
  get('recovery-change').textContent = 'Both routes now call at Pier 7. ' + update.route +
    ' reports a 15-minute delay. Try each version with the same starting schedule.';
  get('recovery-times').replaceChildren(...before.map(row => {
    const updated = after.find(record => record.route === row.route);
    const pair = get('recovery-row').content.cloneNode(true);
    pair.querySelector('dt').textContent = row.route;
    pair.querySelector('time').textContent = clock(row.minute);
    const outcome = pair.querySelector('strong');
    outcome.dataset.pass = String(Boolean(updated));
    outcome.textContent = updated ? clock(updated.minute) : 'Lost';
    return pair;
  }));
  const heading = get('recovery-verdict');
  heading.dataset.pass = String(!lost.length);
  heading.textContent = lost.length ? lost[0].route + ' disappears' : 'Both routes stay on the schedule';
  get('recovery-explanation').textContent = lost.length
    ? 'The old version replaces the entire stop when it saves ' + update.route +
      ' at ' + clock(update.minute) + '. I would block rollback.'
    : 'The fix updates only ' + update.route + ' to ' + clock(update.minute) +
      '. I would verify both links before resuming traffic.';
  const link = new URL(get('route-link').href);
  link.searchParams.set('writer', writer);
  link.hash = 'route-recovery';
  get('recovery-link').href = link.href;
}

function display(changeUrl = true) {
  const key = keys.find(input => input.checked).value;
  const result = reviewRoutes({key, order});
  const [first, last] = order === 'north' ? ['North', 'West'] : ['West', 'North'];
  get('route-order').textContent = first + ' arrives before ' + last;
  const rows = panel.querySelectorAll('tbody tr');
  for (const [i, survivors] of [result.different, result.same].entries()) {
    for (const [column, name] of ['North', 'West'].entries()) {
      const cell = rows[i].cells[column + 1];
      const kept = survivors.includes(name);
      cell.textContent = kept ? 'Kept' : 'Lost';
      cell.dataset.pass = String(kept);
    }
  }
  const passed = result.passed === result.total;
  get('route-score').textContent = result.passed + ' of ' + result.total + ' checks passed';
  get('route-score').dataset.pass = String(passed);
  get('route-verdict').textContent = passed ? 'Both routes survive'
    : key === 'operator' ? last + ' overwrites ' + first : 'Only ' + last + ' survives';
  get('route-explanation').textContent = {
    stop: 'Every update writes to the same row. Try adding the operator to distinguish the routes.',
    operator: 'The first test passes because the operators differ. When one operator runs both routes, the two updates share a row. Try identifying each route at the stop.',
    route: 'Changing the operator updates one entry. Withdrawing West leaves North in place. Try the recovery test below to see what the old version would overwrite.'
  }[key];
  get('route-tests').replaceChildren(...result.checks.map(check => {
    const item = document.createElement('li');
    const status = document.createElement('strong');
    status.dataset.pass = String(check.pass);
    status.textContent = check.pass ? 'Pass' : 'Fail';
    item.append(check.name, status);
    return item;
  }));
  const link = new URL(location.pathname, location.origin);
  link.searchParams.set('key', key);
  link.searchParams.set('first', order);
  link.hash = 'route-review';
  get('route-link').href = link.href;
  recovery.hidden = !passed;
  if (passed) showRecovery();
  else writers.find(radio => radio.value === 'rollback').checked = true;
  if (changeUrl) {
    const current = new URL(location.href);
    for (const [field, value] of link.searchParams) current.searchParams.set(field, value);
    if (!passed) current.searchParams.delete('writer');
    current.hash = link.hash;
    history.replaceState(history.state, '', current);
  }
}
for (const radio of writers) radio.addEventListener('change', () => {
  showRecovery();
  const current = new URL(location.href);
  const link = new URL(get('recovery-link').href);
  for (const [field, value] of link.searchParams) current.searchParams.set(field, value);
  current.hash = link.hash;
  history.replaceState(history.state, '', current);
});
for (const input of keys) input.addEventListener('change', () => display());
get('reverse-order').addEventListener('click', () => {
  order = order === 'north' ? 'west' : 'north';
  display();
});
display(false);
panel.hidden = false;
