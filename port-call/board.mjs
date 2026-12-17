import { dispatch, lots } from './dispatch.mjs?v=3';
import { calls, voyage } from './planner.mjs?v=3';
import { saveJSON, saveText } from './download.mjs?v=2';
import { scenarioDocument, changedShipments, changesCSV } from './manifest.mjs?v=1';

const byId = id => document.getElementById(id);
const place = p => p < 0 ? 'Waitlist' : calls[p].name;
const summary = result => `<strong>${result.volume}</strong> containers · ${result.orders} of ${lots.length} shipments`;
const lot = id => lots.find(l => l.id === id);
const priority = byId('priority');

function explain({ incident, objective }) {
  if (incident === 'withdraw') return 'Gothenburg has lost loading permission. Machinery and timber have no other agreed pickup.';
  if (incident === 'conflict') return 'Two Aarhus notices disagree. Hold all loads there until the terminal resolves the conflict.';
  if (incident === 'late') return 'An earlier booking took 12 spaces at Aarhus. The remaining 18 fit either glass alone or ceramics and textiles together.';
  return objective === 'volume'
    ? 'Moving paper to Aarhus frees all 20 Gothenburg spaces for machinery. Two more containers sail, but one fewer shipment makes the voyage.'
    : 'Paper and timber share Gothenburg. Glass and ceramics share Aarhus. Four shipments sail, leaving two spaces unused.';
}

// Requiring a shipment can force several others to switch ports or wait.
// Show the best feasible replacement plan without changing the selected plan.
function consequence(doc) {
  const { waitlist, plan, checks, priority: id } = doc;
  const { alternative } = waitlist.find(entry => entry.id === id);
  const i = lots.findIndex(l => l.id === id);
  if (!alternative) {
    const reasons = lots[i].ports.map(p => checks[i][p] === 'The notices disagree'
      ? 'The notices for ' + place(p) + ' disagree'
      : checks[i][p]);
    return 'No agreed pickup can take this shipment. ' + reasons.join('. ') + '. Changing the planning goal cannot clear the hold.';
  }
  const changes = changedShipments(doc);
  const additions = changes.filter(row => row.action !== 'Defer' && row.id !== id)
    .map(row => row.action === 'Load'
      ? `${row.name} can also load in ${row.to}.`
      : `${row.name} moves from ${row.from} to ${row.to}.`);
  const displaced = changes.filter(row => row.action === 'Defer');
  const tied = alternative.volume === plan.volume && alternative.orders === plan.orders;
  const count = alternative.orders === 1 ? 'shipment' : 'shipments';
  return [
    `Load ${id} (${lots[i].name}) in ${place(alternative.assignment[i])}.`,
    ...additions,
    `${displaced.map(l => l.name).join(' and ')} would have to wait.`,
    `This plan carries ${alternative.volume} containers in ${alternative.orders} ${count}.`,
    ...(tied ? ['Both totals stay the same.'] : [])
  ].join(' ');
}

// Compare proposed pickups with the optimised plan, never the first-come plan.
function handoff(doc) {
  const rows = changedShipments(doc);
  if (doc.review.status === 'blocked') {
    const reason = doc.incident === 'withdraw'
      ? 'Gothenburg must allow loading again, or the customer must agree to another pickup.'
      : 'The terminal must resolve the conflicting notices at Aarhus before loading can resume.';
    return `<h4 class="blocked">No permitted pickup for ${doc.priority}</h4>
      <p>${reason}</p><p>The original plan stands. The JSON records the hold.</p>`;
  }
  const count = action => rows.reduce((sum, row) => sum + (row.action === action ? row.units : 0), 0);
  const moved = count('Move pickup');
  const stats = [count('Load') + ' added', count('Defer') + ' deferred'];
  if (moved) stats.push(moved + ' rerouted');
  return `<h4>${rows.length} shipments change</h4>
    <p class="units">Containers · ${stats.join(' · ')}</p>
    <table aria-label="Changes from the optimised plan if ${doc.priority} must sail">
      <thead><tr><th scope="col">Shipment</th><th scope="col">Optimised</th><th scope="col">With ${doc.priority}</th></tr></thead>
      <tbody>${rows.map(row => `<tr>
        <th scope="row">${row.id} · ${row.name}<small>${row.units} containers</small></th>
        <td>${row.from}</td><td>${row.to}<small class="${row.action === 'Defer' ? 'blocked' : 'allowed'}">${row.action}</small></td>
      </tr>`).join('')}</tbody>
    </table>`;
}

function showReview(result) {
  const doc = scenarioDocument(result, priority.value);
  const filename = [voyage, doc.incident, doc.objective, doc.priority].join('-');
  const selectedLabel = id => byId(id).selectedOptions[0].textContent;
  byId('priority-context').textContent = [voyage, selectedLabel('goal'), selectedLabel('incident')].join(' · ');
  byId('impact').textContent = consequence(doc);
  byId('handoff').innerHTML = handoff(doc);
  const selected = doc.waitlist.find(entry => entry.id === doc.priority).alternative;
  const equivalent = doc.waitlist.filter(({id, alternative}) =>
    id !== doc.priority && selected && alternative &&
    alternative.assignment.every((port, i) => port === selected.assignment[i]));
  const note = byId('same-plan');
  note.hidden = equivalent.length === 0;
  if (equivalent.length) {
    const others = equivalent.map(({id}) => id + ' (' + lot(id).name + ')').join(' or ');
    note.textContent = `Giving ${others} priority produces the same plan. The downloads record which shipment you chose.`;
  }
  byId('export-plan').onclick = () => saveJSON(doc, filename + '.json');
  const csv = byId('export-changes');
  csv.hidden = doc.review.status === 'blocked';
  csv.onclick = csv.hidden ? null : () => saveText(changesCSV(doc), filename + '-changes.csv', 'text/csv;charset=utf-8');
  // Only share the three manifest inputs. Exclude unrelated URL parameters and booking state.
  const params = new URLSearchParams({ goal: doc.objective, incident: doc.incident, priority: doc.priority });
  byId('review-link').href = '?' + params + '#priority-review';
  byId('priority-review').hidden = false;
}

function keepScenario() {
  const url = new URL(location.href);
  for (const [id, fallback] of [['goal', 'volume'], ['incident', 'clear'], ['priority', null]]) {
    const control = byId(id);
    if (control.value === (fallback ?? control.options[0].value)) url.searchParams.delete(id);
    else url.searchParams.set(id, control.value);
  }
  if (url.href !== location.href) history.replaceState(history.state, '', url);
}

function paint(previous = priority.value) {
  const r = dispatch(byId('incident').value, byId('goal').value);
  const { first, plan, checks, loadable, waitlist } = r;
  const spaces = loadable.reduce((sum, n) => sum + n, 0);
  const expanded = byId('manifest').querySelector('details')?.open;
  const rows = lots.map(({ id, name, units }, i) => {
    const a = first.assignment[i], b = plan.assignment[i];
    return `<tr><th scope="row">${id} · ${name}<small>${units} containers</small></th><td>${place(a)}</td><td class="${b < 0 ? 'blocked' : 'allowed'}">${place(b)}${a === b ? '' : ' *'}</td></tr>`;
  }).join('');
  const lanes = calls.map(({ name }, p) => {
    const booked = lots.filter((_, i) => plan.assignment[i] === p);
    const count = booked.reduce((n, l) => n + l.units, 0);
    const note = loadable[p] ? (loadable[p] - count) + ' free' : p === 2 ? 'Conflicting notices' : 'Discharge only';
    return `<div><b>${name}</b><div class="bays" aria-hidden="true">${booked.map(l => `<i style="width:${l.units * 100 / loadable[p]}%">${l.id}</i>`).join('')}</div><small>${count} planned · ${note}</small></div>`;
  }).join('');
  const change = plan.assignment.filter((p, i) => first.assignment[i] !== p).length;
  byId('manifest').innerHTML = `
    <div class="scores"><div>First come, first served<br>${summary(first)}</div><div>Optimised<br>${summary(plan)}</div></div>
    <p class="small">Optimised plan uses ${plan.volume} of ${spaces} permitted loading spaces. ${change ? '' : 'Both plans assign the same shipments.'}</p>
    <div class="lanes">${lanes}</div>
    <p class="explain">${explain(r)}</p>
    <table aria-label="Shipment assignments by planning method"><thead><tr><th>Shipment</th><th>First come</th><th>Optimised</th></tr></thead><tbody>${rows}</tbody></table>
    ${change ? `<p class="small">* ${change} assignments differ from first come, first served.</p>` : ''}
    <details ${expanded ? 'open' : ''}><summary>Inspect the rules and the algorithm</summary>
      <p>First come takes the first eligible port in schedule order. The optimiser also tries waiting. It remembers the best remaining plan for each combination of shipment and free spaces. This run evaluated ${r.states} distinct planning states. Ties use the other goal, then shipment and port order.</p>
      <p>For each waitlisted shipment, the optimiser runs again with waiting disallowed for that shipment. Pickup agreements, port notices and capacity still apply. The comparison leaves the original plan unchanged.</p>
      ${lots.map((l, i) => `<p><b>${l.id}</b> · ${checks[i].map((reason, p) => place(p) + ' — ' + reason).join(' · ')}</p>`).join('')}
      <p>These checks precede competition for space. The separate booking below uses the same permission rules. This comparison never writes a booking.</p>
      <p>The independent test checks all 729 ways to assign six shipments to Gothenburg, Aarhus or the waitlist, including the alternatives above.</p>
      <div class="related"><a href="https://github.com/SimplyHarbans/simplyharbans.github.io/blob/main/port-call/dispatch.mjs">Planning code</a><a href="https://github.com/SimplyHarbans/simplyharbans.github.io/blob/main/dispatch.test.mjs">Independent enumeration test</a></div>
    </details>`;
  byId('result-status').textContent = `Optimised plan uses ${plan.volume} of ${spaces} spaces for ${plan.orders} shipments. ${explain(r)}`;
  priority.replaceChildren(...waitlist.map(({ id }) => {
    const item = lot(id);
    return new Option(`${id} · ${item.name} (${item.units})`, id, false, id === previous);
  }));
  const note = byId('selection-note');
  note.hidden = !previous || previous === priority.value;
  if (!note.hidden) {
    note.textContent = lot(previous)
      ? `${previous} already sails in this plan. Showing ${priority.value} from the waitlist.`
      : `Unknown priority. Showing ${priority.value} from the waitlist.`;
  }
  priority.onchange = () => {
    note.hidden = true;
    showReview(r);
    keepScenario();
  };
  showReview(r);
}

byId('reset-plan').onclick = () => {
  byId('goal').value = 'volume';
  byId('incident').value = 'clear';
  paint(null);
  keepScenario();
  byId('goal').focus();
};

const options = new URLSearchParams(location.search);
for (const id of ['incident', 'goal']) {
  const control = byId(id);
  if ([...control.options].some(item => item.value === options.get(id))) control.value = options.get(id);
  control.onchange = () => { paint(); keepScenario(); };
}
paint(options.get('priority'));
if (!byId('selection-note').hidden) keepScenario();
if (location.hash === '#priority-review') {
  byId('priority-review').scrollIntoView({ behavior: 'instant' });
}
