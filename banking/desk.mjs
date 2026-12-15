import {ClearingDesk, scenarios, totals, difference} from './engine.mjs?v=3';

const $ = id => document.getElementById(id);
const desk = new ClearingDesk();
const labels = {
  AMOUNT: 'Amount', DUPLICATE: 'Duplicate', MISSING: 'Missing',
  UNEXPECTED: 'Unexpected', CURRENCY: 'Currency', MATCH: 'Match'
};
const digits = new Intl.NumberFormat('en-US', {maximumFractionDigits: 2});
const money = minor => digits.format(minor / 100);
const signed = minor => minor === null ? '—' :
  (minor < 0 ? '−' : minor > 0 ? '+' : '') + money(Math.abs(minor));
const pad = value => String(value).padStart(2, '0');
const icon = name => '<svg aria-hidden="true"><use href="#' + name + '"/></svg>';
let selected = desk.snapshot.lines[0];

// A fine engraved pattern, deliberately separate from the numerical display.
function engrave() {
  for (let i = 0; i < 38; i++) {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M0 144 Q90 ' + (84 + i * 2) + ' 185 ' + (139 - i * .5) +
      ' T375 ' + (125 - i * .35) + ' Q475 ' + (51 + i * 3) + ' 545 ' + (134 - i * 1.55) +
      ' T716 ' + (2 + i * 3.6));
    $('engraving').append(path);
  }
}

function summary() {
  const {snapshot, closed, reviewed} = desk;
  const ready = snapshot.evidence.decision === 'READY';
  const n = snapshot.exceptions.length;
  for (const side of ['statement', 'ledger']) {
    const target = $(side + '-total');
    const values = Object.entries(totals(snapshot[side])).sort();
    target.classList.toggle('split', values.length > 1);
    target.innerHTML = values.map(([currency, minor]) => currency + ' ' + money(minor)).join('<br>');
  }
  const net = difference(snapshot);
  $('net').classList.toggle('split', net === null);
  $('net').textContent = net === null ? 'Mixed currencies' : 'NOK ' + signed(net);
  $('verdict').classList.toggle('ready', ready);
  $('verdict-icon').setAttribute('href', ready ? '#check' : '#hold');
  $('decision').textContent = snapshot.evidence.decision;
  $('count').textContent = closed ? 'Closed' : ready ? reviewed + '/' + snapshot.lines.length + ' reviewed'
    : n + (n === 1 ? ' exception' : ' exceptions');
  $('units').textContent = snapshot.lines.length + ' references · ' + (net === null ? 'NOK & EUR' : 'NOK');
  $('snapshot').textContent = 'Snapshot ' + pad(desk.revision);
  $('note').classList.toggle('clear', ready);
  const context = {
    offset: 'Totals agree. Two NOK 300 errors cancel each other out.',
    replay: 'L-1041 arrived twice with the same ID and amount. It counts once.',
    duplicate: 'Two different ledger IDs share one reference. Both postings count.',
    missing: 'Totals agree, but one reference is missing and another is unexpected.',
    currency: 'Keep NOK and EUR separate. The amounts use different currencies.',
    clean: 'All references match. Confirm each one before closing the batch.'
  };
  $('insight').textContent = closed ? 'Batch closed. All references matched and you confirmed each one.'
    : desk.canClose ? 'You confirmed every reference. You can now close the batch.'
    : desk.revision > 1 ? 'The corrected records match. Review each reference in this new snapshot.'
    : context[desk.scenario];
}

function tag(line, progress = false) {
  const logged = progress && (desk.hasReview(line.ref) || desk.hasRequest(line.ref));
  const ok = line.code === 'MATCH';
  const label = logged ? (ok ? 'Reviewed' : 'Requested') : labels[line.code];
  const style = logged ? 'logged' : ok ? 'ok' : '';
  return '<span class="tag ' + style + '">' + icon(ok ? 'check' : logged ? 'arrow' : 'alert') + label + '</span>';
}

// All template values come from the built-in fixtures, restricted IDs, enum
// labels and formatted numbers. A reference button is also the row's key.
function comparison() {
  const mixed = difference(desk.snapshot) === null;
  function cell(rows) {
    return Object.entries(totals(rows)).map(([currency, minor]) =>
      (mixed ? '<span class="unit">' + currency + '</span> ' : '') + money(minor)).join(' / ') || '—';
  }
  $('references').innerHTML = desk.snapshot.lines.map(line => {
    const active = selected === line;
    return `<tr role="row" class="${active ? 'current' : ''}" data-code="${line.code}">
      <th role="rowheader" scope="row"><button class="pick" data-ref="${line.ref}" aria-pressed="${active}"
        aria-controls="detail">${line.ref}</button></th>
      <td role="cell" data-label="Statement">${cell(line.statement)}</td>
      <td role="cell" data-label="Ledger">${cell(line.ledger)}</td>
      <td role="cell" data-label="Difference">${signed(difference(line))}</td>
      <td role="cell"><div class="finding">${tag(line, true)}${icon('chevron')}</div></td>
    </tr>`;
  }).join('');
}

function explain(line) {
  if (desk.closed) return 'You confirmed this match before closing the batch.';
  if (desk.hasReview(line.ref)) return 'You confirmed this match on snapshot ' + pad(desk.revision) + '.';
  const delta = difference(line);
  switch (line.code) {
    case 'AMOUNT': return 'The ledger is NOK ' + money(Math.abs(delta)) + (delta > 0 ? ' short.' : ' too high.');
    case 'MISSING': return 'The statement has a record with no corresponding ledger entry.';
    case 'UNEXPECTED': return 'The ledger has an entry with no supporting statement record.';
    case 'CURRENCY': return 'The ledger says EUR. The statement says NOK. No conversion is assumed.';
    case 'DUPLICATE': return 'The two ledger IDs identify separate postings against the same reference.';
    case 'MATCH':
      if (desk.canReceive) return 'This reference matches. Receive the corrected snapshot to review all references again.';
      if (desk.snapshot.exceptions.length) return 'This reference matches. A new snapshot will require a fresh review of every reference.';
      return 'The reference, currency and amount agree. Confirm your review.';
  }
}

function records(side, name) {
  const rows = selected[side];
  if (!rows.length) return '<div class="event"><span>' + name + '</span>—<b>No record</b></div>';
  return rows.map(row => {
    const deliveries = desk.snapshot.evidence[side].filter(item => item.id === row.id).length;
    return `<div class="event"><span>${name}</span>${row.id}<b>${row.currency} ${money(row.minor)}</b>
      ${deliveries > 1 ? '<small>' + deliveries + ' deliveries · counted once</small>' : ''}</div>`;
  }).join('');
}

function outstanding() {
  return desk.snapshot.exceptions.find(row => !desk.hasRequest(row.ref)) ??
    desk.snapshot.lines.find(row => row.code === 'MATCH' && !desk.hasReview(row.ref));
}

function detail() {
  $('selected-ref').textContent = selected.ref;
  $('result').innerHTML = tag(selected);
  $('events').innerHTML = records('statement', 'Statement') + records('ledger', 'Ledger');
  $('explanation').textContent = explain(selected) + (desk.hasRequest(selected.ref) ? ' Correction requested.' : '');
  const match = selected.code === 'MATCH';
  const next = outstanding();
  const progress = desk.snapshot.exceptions.length
    ? desk.requested + '/' + desk.snapshot.exceptions.length + ' corrections requested'
    : desk.reviewed + '/' + desk.snapshot.lines.length + ' matches confirmed';
  $('review-state').textContent = 'Snapshot ' + pad(desk.revision) + ' · ' + progress;
  let action;
  if (desk.canReceive) action = 'receive-snapshot';
  else if (!match && !desk.hasRequest(selected.ref)) action = 'request-correction';
  else if (match && !desk.hasReview(selected.ref)) action = 'confirm-match';
  else if (next) {
    action = 'continue';
    $('continue').innerHTML = 'Review ' + next.ref + ' ' + icon('arrow');
  }
  for (const button of document.querySelectorAll('.next-step button')) button.hidden = button.id !== action;
  $('finished').hidden = !!action;
  $('finished').textContent = desk.closed ? 'Simulation closed' : 'Review complete. Close the batch below.';
  return action;
}

function controls() {
  const {snapshot, requested, reviewed, closed, canClose, canReceive} = desk;
  const n = snapshot.exceptions.length;
  $('close-day').disabled = !canClose;
  $('close-day').classList.toggle('closed', closed);
  $('close-icon').setAttribute('href', closed ? '#check' : canClose ? '#arrow' : '#lock');
  $('close-label').textContent = closed ? 'Batch closed' : 'Close batch';
  $('progress').textContent = closed ? 'Simulation closed. You can still export the final snapshot.'
    : canClose ? 'All matches confirmed. Close the batch to sign off.'
    : canReceive ? 'All corrections requested. Receive a new snapshot to check the results.'
    : n ? requested + ' of ' + n + ' corrections requested. Every reference must match before close.'
    : reviewed + ' of ' + snapshot.lines.length + ' matches confirmed. Review each one to unlock close.';
}

function download(evidence, run, revision) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(evidence, null, 2) + '\n'], {type: 'application/json'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'clearing-desk-' + pad(run) + '-' + pad(revision) + '-' + evidence.decision + '.json';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  $('status').textContent = 'Exported ' + link.download;
}

function audit() {
  const log = $('audit-log');
  const events = desk.audit;
  $('entries').textContent = events.length + (events.length === 1 ? ' entry' : ' entries');
  for (const event of events.slice(log.children.length)) {
    const {run, revision, scenario, action, ref, evidence} = event;
    const item = document.createElement('li');
    const label = 'Run ' + pad(run) + ' · Snapshot ' + pad(revision);
    const descriptions = {
      received: scenarios[scenario] + ' · ' + (revision > 1 ? 'New records received. Reviews reset.' : 'Batch received.') + ' ' + (evidence?.decision ?? ''),
      requested: 'Correction requested for ' + ref,
      confirmed: 'Match confirmed for ' + ref,
      closed: 'You signed off and closed this simulation.'
    };
    item.innerHTML = '<span>' + label + '</span>' + descriptions[action];
    if (evidence) {
      const receipt = document.createElement('button');
      receipt.textContent = 'Save JSON';
      receipt.setAttribute('aria-label', 'Save JSON for ' + label);
      receipt.addEventListener('click', () => download(evidence, run, revision));
      item.append(receipt);
    }
    log.append(item);
  }
}

function render(message = '', focusAction = false) {
  summary();
  comparison();
  const action = detail();
  controls();
  audit();
  $('status').textContent = message + ' ' + selected.ref + '. ' + $('explanation').textContent + ' ' + $('progress').textContent;
  if (focusAction) $(action ?? 'close-day').focus();
}

function start() {
  desk.start($('scenario').value);
  selected = desk.snapshot.exceptions[0] ?? desk.snapshot.lines[0];
  render(scenarios[desk.scenario] + '. New review.');
}

function step(direction) {
  const lines = desk.snapshot.lines;
  selected = lines[(lines.indexOf(selected) + direction + lines.length) % lines.length];
  render();
}

// An action can move focus to a different reference or to Close batch.
// Require a fresh keystroke for each decision, even when Enter is held down.
document.addEventListener('keydown', event => {
  if (event.repeat && event.key === 'Enter' && event.target.matches('button')) event.preventDefault();
});

$('scenario').value = desk.scenario;
$('scenario').addEventListener('change', start);
$('reset').addEventListener('click', start);
$('references').addEventListener('click', event => {
  const row = event.target.closest('tr');
  if (!row) return;
  selected = desk.snapshot.lines[row.sectionRowIndex];
  render();
  $('detail').focus({preventScroll: true});
  $('detail').scrollIntoView({block: 'nearest'});
});
$('previous').addEventListener('click', () => step(-1));
$('next').addEventListener('click', () => step(1));
$('request-correction').addEventListener('click', () => {
  const {ref} = selected;
  desk.request(ref);
  if (!desk.canReceive) selected = outstanding();
  render('Requested correction for ' + ref + '.', true);
});
$('receive-snapshot').addEventListener('click', () => {
  desk.receive();
  selected = desk.snapshot.lines[0];
  render('New snapshot. Previous reviews cleared.', true);
});
$('confirm-match').addEventListener('click', () => {
  const {ref} = selected;
  desk.confirm(ref);
  selected = outstanding() ?? selected;
  render('Confirmed ' + ref + '.', true);
});
$('continue').addEventListener('click', () => {
  selected = outstanding();
  render('', true);
});
$('close-day').addEventListener('click', () => {
  desk.close();
  render('Batch closed.');
  $('export').focus();
});
$('audit').addEventListener('click', () => {
  $('audit-log').hidden = !$('audit-log').hidden;
  $('audit').setAttribute('aria-expanded', String(!$('audit-log').hidden));
});
$('export').addEventListener('click', () => download(desk.snapshot.evidence, desk.audit.at(-1).run, desk.revision));

engrave();
render();
