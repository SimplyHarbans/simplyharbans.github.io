import {reviewRoutes} from './routes.mjs';

const get = id => document.getElementById(id);
const panel = get('route-panel');
const keys = [...panel.querySelectorAll('input[name="route-key"]')];
const params = new URLSearchParams(location.search);
let order = params.get('first') === 'west' ? 'west' : 'north';
const selected = keys.find(radio => radio.value === params.get('key'));
if (selected) selected.checked = true;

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
    : key === 'operator' ? 'One operator loses ' + first : 'Only ' + last + ' survives';
  get('route-explanation').textContent = {
    stop: 'Every update writes to the same row. Try adding the operator to distinguish the routes.',
    operator: 'The first test passes because the operators differ. When one runs both routes, ' +
      last + ' overwrites ' + first + '. Try identifying each route at the stop.',
    route: 'Each route keeps its own link. Changing the operator updates one entry. Withdrawing West leaves North in place. The next decision is whether the old version can still read this data.'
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
  if (changeUrl) {
    const current = new URL(location.href);
    for (const [field, value] of link.searchParams) current.searchParams.set(field, value);
    current.hash = link.hash;
    history.replaceState(history.state, '', current);
  }
}
for (const input of keys) input.addEventListener('change', () => display());
get('reverse-order').addEventListener('click', () => {
  order = order === 'north' ? 'west' : 'north';
  display();
});
display(false);
panel.hidden = false;
