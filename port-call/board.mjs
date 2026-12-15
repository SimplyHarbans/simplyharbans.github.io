import { dispatch, lots } from './dispatch.mjs?v=3';
import { calls, voyage } from './planner.mjs?v=3';
import { saveJSON } from './download.mjs';

const byId = id => document.getElementById(id);
const place = p => p < 0 ? 'Waitlist' : calls[p].name;
const summary = result => `<strong>${result.volume}</strong> containers · ${result.orders} of ${lots.length} shipments`;
const lot = id => lots.find(l => l.id === id);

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
function consequence({ waitlist, plan, checks }, id) {
  const { alternative } = waitlist.find(entry => entry.id === id);
  const i = lots.findIndex(l => l.id === id);
  if (!alternative) {
    const reasons = lots[i].ports.map(p => checks[i][p] === 'The notices disagree'
      ? 'The notices for ' + place(p) + ' disagree'
      : checks[i][p]);
    return 'No agreed pickup can take this shipment. ' + reasons.join('. ') + '. Changing the planning goal cannot clear the hold.';
  }
  const changes = lots.flatMap((item, j) => {
    const before = plan.assignment[j], after = alternative.assignment[j];
    if (before === after || after < 0 || j === i) return [];
    return [before < 0
      ? `${item.name} can also load in ${place(after)}.`
      : `${item.name} moves from ${place(before)} to ${place(after)}.`];
  });
  const displaced = lots.filter((_, j) => plan.assignment[j] >= 0 && alternative.assignment[j] < 0);
  const tied = alternative.volume === plan.volume && alternative.orders === plan.orders;
  const count = alternative.orders === 1 ? 'shipment' : 'shipments';
  return [
    `Load ${id} (${lots[i].name}) in ${place(alternative.assignment[i])}.`,
    ...changes,
    `${displaced.map(l => l.name).join(' and ')} would have to wait.`,
    `This plan carries ${alternative.volume} containers in ${alternative.orders} ${count}.`,
    ...(tied ? ['Both totals stay the same. Shipment and port order break the tie.'] : [])
  ].join(' ');
}

// A shared link describes only the fictional manifest. Never replay a booking.
const options = new URLSearchParams(location.search);
function keepScenario() {
  const url = new URL(location.href);
  for (const [id, fallback] of [['goal', 'volume'], ['incident', 'clear'], ['priority', null]]) {
    const control = byId(id);
    if (control.value === (fallback ?? control.options[0].value)) url.searchParams.delete(id);
    else url.searchParams.set(id, control.value);
  }
  if (url.href !== location.href) history.replaceState(history.state, '', url);
}

function paint() {
  const r = dispatch(byId('incident').value, byId('goal').value);
  const { first, plan, checks, loadable, waitlist } = r;
  const spaces = loadable.reduce((sum, n) => sum + n, 0);
  const expanded = byId('manifest').querySelector('details')?.open;
  const previous = byId('priority')?.value ?? options.get('priority');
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
    <div class="priority">
      <label for="priority">What if this shipment must sail?</label>
      <select id="priority">${waitlist.map(({ id }) => `<option value="${id}" ${id === previous ? 'selected' : ''}>${id} · ${lot(id).name} (${lot(id).units})</option>`).join('')}</select>
      <output id="impact" for="priority"></output>
    </div>
    <details ${expanded ? 'open' : ''}><summary>Inspect the rules and the algorithm</summary>
      <p>First come takes the first eligible port in schedule order. The optimiser also tries waiting. It remembers the best remaining plan for each combination of shipment and free spaces. This run evaluated ${r.states} distinct planning states. Ties use the other goal, then shipment and port order.</p>
      <p>For each waitlisted shipment, the optimiser runs again with waiting disallowed for that shipment. Pickup agreements, port notices and capacity still apply. The comparison leaves the original plan unchanged.</p>
      ${lots.map((l, i) => `<p><b>${l.id}</b> · ${checks[i].map((reason, p) => place(p) + ' — ' + reason).join(' · ')}</p>`).join('')}
      <p>These checks precede competition for space. The separate booking below uses the same permission rules. This comparison never writes a booking.</p>
      <p>The independent test checks all 729 ways to assign six shipments to Gothenburg, Aarhus or the waitlist, including the alternatives above.</p>
      <div class="related"><a href="https://github.com/SimplyHarbans/simplyharbans.github.io/blob/main/port-call/dispatch.mjs">Planning code</a><a href="https://github.com/SimplyHarbans/simplyharbans.github.io/blob/main/dispatch.test.mjs">Independent enumeration test</a></div>
    </details>`;
  byId('result-status').textContent = `Optimised plan uses ${plan.volume} of ${spaces} spaces for ${plan.orders} shipments. ${explain(r)}`;
  const priority = byId('priority');
  const showImpact = () => { byId('impact').textContent = consequence(r, priority.value); };
  priority.onchange = () => { showImpact(); keepScenario(); };
  showImpact();
  byId('export-plan').onclick = () => {
    const doc = {
      schema: 'port-call.what-if.v1', voyage, ports: calls.map(c => c.name), lots, ...r,
      legend: 'Synthetic scenario only. Port indices are zero-based. -1 means waitlist. Capacity includes unavailable stops. Loadable counts only permitted spaces. Each waitlist alternative requires that shipment to sail. Null means no eligible pickup.'
    };
    saveJSON(doc, voyage + '-' + r.incident + '-' + r.objective + '.json');
  };
}

byId('reset-plan').onclick = () => {
  byId('goal').value = 'volume';
  byId('incident').value = 'clear';
  if (byId('priority')) byId('priority').selectedIndex = -1;
  paint();
  keepScenario();
  byId('goal').focus();
};
for (const id of ['incident', 'goal']) {
  const control = byId(id);
  if ([...control.options].some(item => item.value === options.get(id))) control.value = options.get(id);
  control.onchange = () => { paint(); keepScenario(); };
}
paint();
