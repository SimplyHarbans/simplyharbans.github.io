import { calls, voyage, baseline, edition, rules, scenarios, decision, alternative, forecast, bookingReceipt, initial } from './planner.mjs?v=3';
import { saveJSON } from './download.mjs';
import { transact } from './store.mjs?v=3';

const planner = document.querySelector('#planner');
const error = document.querySelector('#error');
const arrow = '<span aria-hidden="true">→</span>';
const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const button = (id, label, secondary = false) =>
  `<button class="button${secondary ? ' secondary' : ''}" id="${id}" type="button">${label}</button>`;
const options = (values, selected) => Object.entries(values).map(([key, value]) =>
  `<option value="${key}" ${selected === key ? 'selected' : ''}>${escape(value)}</option>`).join('');

let plan;
let busy = false;

function schedule() {
  return `<div class="sailing"><h2>North Sea <span>· ${voyage}</span></h2>
    <span>June 2030 · UTC</span>
    <button type="button" id="reset">Reset<span> voyage</span></button></div>
    <div class="route" role="group" aria-label="Select a loading call">
    ${calls.map(c => {
      const d = decision(plan, c.id);
      const setting = plan.settings[c.id];
      const label = setting.evidence !== 'current' ? scenarios[setting.evidence] :
        d.code === 'space' ? 'Too little space' : rules[setting.rule];
      return `<button type="button" data-port="${c.id}" aria-pressed="${plan.port === c.id}"
        ${plan.phase !== 'plan' ? 'disabled' : ''}>
        <span class="date">${c.date} <span>· ${c.time}</span></span>
        <span class="track" aria-hidden="true"><i></i></span>
        <strong>${c.name}</strong><span class="permission ${d.eligible ? 'allowed' : ''}">${escape(label)}</span>
      </button>`;
    }).join('')}</div>`;
}

function inputs(d, editing) {
  const setting = plan.settings[plan.port];
  return `<details id="settings" ${editing ? 'open' : ''}>
    <summary>Change cargo or port rules</summary>
    <form id="changes">
      <label>Containers<input type="number" inputmode="numeric" id="quantity" required min="1" max="99" step="1" value="${plan.quantity}"></label>
      <label>${d.call.name} permission<select id="rule">${options(rules, setting.rule)}</select></label>
      <label>Evidence<select id="evidence">${options(scenarios, setting.evidence)}</select></label>
      <button type="submit" class="button secondary">Apply changes</button>
    </form>
    <p id="draft" role="status" hidden>Apply changes to recheck this plan or <button type="button" id="discard">discard edits</button>.</p>
    <p>One shipment travels together. Quantity applies to the whole route. The notice changes only at ${d.call.name}. Earlier forecast entries stay fixed.</p>
  </details>`;
}

function headline(label, title, body, tone = '') {
  return `<p class="eyebrow ${tone}">${label}</p><h2 id="decision" tabindex="-1">${title}</h2><p>${body}</p>`;
}

function panel(d, editing) {
  const { phase, quantity, order } = plan;
  const next = alternative(plan);
  const place = d.call.name;
  const cargo = quantity + (quantity === 1 ? ' container' : ' containers');
  const summary = `${place} · ${d.call.date}, ${d.call.time} UTC · ${cargo}`;
  switch (phase) {
    case 'plan': {
      const help = d.eligible ? 'Review the forecast before you commit.' : next
        ? `${next.name} is the next eligible stop.`
        : 'No later call fits. Select another stop or change the inputs below.';
      const action = d.eligible ? button('review', 'Review allocation ' + arrow)
        : next ? button('alternative', 'Try ' + next.name + ' ' + arrow) : button('edit', 'Change inputs');
      return headline(`${d.eligible ? 'Eligible' : 'Blocked'} · ${cargo}`, d.title, d.reason, d.eligible ? 'allowed' : 'blocked')
        + `<p class="hint">${help}</p><div class="choices">${action}</div>` + inputs(d, editing);
    }
    case 'review':
      return headline('Review · No change yet', 'Load in ' + place + '?', summary)
        + `<p class="hint">${escape(rules[order.evidence[0].rule])}. This adds ${quantity} to ${place} and raises the voyage forecast from ${baseline} to ${baseline + quantity}.</p>
        <label class="simulate"><input id="lose" type="checkbox" checked> Simulate a lost reply after sending</label>
        <div class="choices">${button('commit', 'Commit allocation')}${button('back', 'Go back', true)}</div>`;
    case 'pending':
      return headline('Reply lost · Outcome unknown', 'Did it go through?', summary, 'blocked')
        + `<p class="hint">The reply was interrupted. The last known count is still ${baseline}. Retry the same request to check the outcome without adding the cargo twice.</p>
        <div class="choices">${button('retry', 'Retry same request ' + arrow)}</div>`;
    case 'done':
      return headline('Confirmed · One allocation', `${cargo} added once`, summary, 'allowed')
        + `<p class="hint">${plan.retries ? 'The retry returned the saved receipt. The count stayed at ' + (baseline + quantity) + '.' : 'The forecast now includes this shipment.'} ${place} went from ${d.call.base} to ${d.call.base + quantity}. Other calls stayed the same.</p>
        <p class="receipt">Receipt ${escape(order.id.slice(0, 8))} · ${plan.retries} ${plan.retries === 1 ? 'retry' : 'retries'}</p>
        <div class="choices">${button('retry', 'Retry same request', true)}${button('save-receipt', 'Download receipt JSON', true)}${button('again', 'Start over')}</div>`;
    default:
      throw new Error('Unknown saved plan.');
  }
}

function counts(d) {
  const { rows, total, receipt } = forecast(plan);
  const pending = plan.phase === 'pending';
  const preview = !pending && !receipt && d.eligible;
  const note = pending ? 'Last known total. Awaiting confirmation.' :
    receipt ? 'One allocation counted. Retries add zero.' :
    preview ? 'Proposed only. The saved total is still ' + total + '.' : 'Blocked. Nothing added to the forecast.';
  return `<aside class="counts" aria-label="Load forecast">
    <h2>${pending ? 'Last known forecast' : 'Load forecast'}</h2>
    <div class="total">${receipt ? baseline : total} ${preview || receipt ? arrow + ' <strong>' + (baseline + plan.quantity) + '</strong>' : ''}<span>containers</span></div>
    <p>${note}</p>
    <dl>${rows.map(row => `<div ${row.id === plan.port ? 'class="selected"' : ''}>
      <dt>${row.name}</dt><dd>${row.base}${row.id === plan.port && (preview || receipt) ?
        ' ' + arrow + ' <strong>' + (preview ? row.base + plan.quantity : row.count) + '</strong>' : ''}</dd></div>`).join('')}</dl>
    <p class="small">Sum of planned loads across these three calls.</p></aside>`;
}

function trace(d) {
  const { call, evidence, checks } = d;
  const start = initial();
  const log = ['Voyage opened. ' + baseline + ' containers already forecast.',
    decision(start).title + '. The request for ' + start.quantity + ' did not change the forecast.', ...plan.history];
  return `<details id="trace"><summary>Decision trace <span>Evidence, rules &amp; history</span></summary>
    <div class="explain">
      <section><h3>What the planner found</h3>
        <p>A schedule lists the stop. A matching, current notice determines what the ship can do there.</p>
        <p class="meta">${voyage} / ${call.id} · Schedule edition ${edition}</p>
        ${evidence.map(r => `<p>${r.source} · Edition ${r.edition} · ${escape(rules[r.rule])}</p>`).join('') || '<p>No notice returned.</p>'}
        <p>Before this request, ${call.base} of ${call.limit} planned load spaces were taken. ${d.free} remained.</p>
      </section>
      <section><h3>Why this decision?</h3><ol class="checks">${checks.map(check =>
        `<li><b class="${check.ok ? 'allowed' : 'blocked'}">${check.ok ? 'Pass' : 'Stop'}</b> ${check.label}<small>${check.detail}</small></li>`).join('')}</ol>
        <p>${d.eligible ? 'All loading checks passed.' : 'The first failed check stops the request.'}</p>
      </section>
      <section><h3>Forecast history</h3>
        <ol>${log.map(entry => '<li>' + escape(entry) + '</li>').join('')}</ol>
        ${plan.order ? '<p class="meta">Request ID<br>' + escape(plan.order.id) + '</p>' : ''}
        <p>Review fixes the port, quantity and notice under one request ID. One IndexedDB transaction checks the latest version and saves the allocation. A stale tab cannot overwrite it. A retry with the same ID returns the saved receipt.</p><p><a href="https://github.com/SimplyHarbans/simplyharbans.github.io/blob/main/port-call/store.mjs">IndexedDB transaction ↗</a> · <a href="../lab/#release">Review a release ↗</a></p>
      </section>
    </div></details>`;
}

function render(target, editing = false) {
  if (!Number.isInteger(plan.quantity) || plan.quantity < 1 || plan.quantity > 99) throw new Error('Invalid saved quantity.');
  const d = decision(plan);
  const expanded = planner.querySelector('#trace')?.open;
  planner.innerHTML = schedule() + `<div class="board"><section class="decision" aria-labelledby="decision">${panel(d, editing)}</section>${counts(d)}</div>` + trace(d);
  planner.querySelector('#trace').open = !!expanded;
  if (target) {
    const node = planner.querySelector(target);
    node.focus({ preventScroll: true });
    if (target === '#decision') {
      const box = node.closest('.decision');
      if (box.getBoundingClientRect().bottom > innerHeight || box.getBoundingClientRect().top < 0)
        box.scrollIntoView({ block: 'start' });
    } else node.scrollIntoView({ block: 'nearest' });
  }
}

async function run(action, target, editing) {
  if (busy) return;
  busy = true;
  planner.inert = true;
  error.hidden = true;
  try {
    plan = await transact(plan?.version, action);
    planner.inert = false;
    render(target ?? (plan.phase === 'plan' ? null : '#decision'), editing);
  } catch (failure) {
    planner.inert = true;
    planner.replaceChildren();
    error.hidden = false;
    error.innerHTML = '<p>Could not verify the saved plan. It may have changed in another tab, or browser storage may be unavailable. Reload before continuing.</p>' + button('reload', 'Reload plan');
    error.querySelector('button').onclick = () => location.reload();
    error.focus();
    console.error(failure);
  } finally {
    busy = false;
  }
}

planner.addEventListener('input', event => {
  if (!event.target.closest('#changes')) return;
  planner.querySelector('#draft').hidden = false;
  planner.querySelector('#settings summary').textContent = 'Unapplied changes';
  planner.querySelectorAll('.route button, #review, #alternative').forEach(b => { b.disabled = true; });
});

planner.addEventListener('submit', event => {
  event.preventDefault();
  const form = event.target.elements;
  run({ type: 'edit', quantity: form.quantity.valueAsNumber,
    setting: { rule: form.rule.value, evidence: form.evidence.value } }, '#decision', true);
});

planner.addEventListener('click', event => {
  const control = event.target.closest('button[type=button]');
  if (!control || busy) return;
  if (control.dataset.port) {
    run({ type: 'edit', port: control.dataset.port }, '#decision');
    return;
  }
  const type = control.id;
  if (type === 'reset' || type === 'again') {
    if (confirm('Reset this synthetic voyage? Its allocation, rules and history will be cleared in this browser.')) run({ type: 'reset' }, '#reset');
  } else if (type === 'save-receipt') {
    saveJSON(bookingReceipt(plan), voyage + '-' + plan.receipt.id + '.json');
  } else if (type === 'discard') {
    render('#decision');
  } else if (type === 'alternative') {
    run({ type: 'edit', port: alternative(plan).id }, '#decision');
  } else if (type === 'edit') {
    planner.querySelector('#settings').open = true;
    planner.querySelector('#quantity').focus();
  } else {
    run({ type, id: plan.order?.id, loseReply: planner.querySelector('#lose')?.checked }, '#decision');
  }
});

run();
