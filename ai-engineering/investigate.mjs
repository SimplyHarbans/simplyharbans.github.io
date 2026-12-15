import {investigate} from './integration.mjs?v=3';

const get = id => document.getElementById(id);
const scenario = get('delivery-scenario');
const resend = get('retry-booking');
// A URL reconstructs a synthetic display only. No command leaves this page.
const params = new URLSearchParams(location.search);
const requested = params.get('delivery');
scenario.value = [...scenario.options].some(o => o.value === requested) ? requested : 'missing';
let attempts = requested === 'missing' && ['1','2'].includes(params.get('replays'))
  ? Number(params.get('replays')) : 0;

function hourRow(name, booked, reported, calendar) {
  const row = document.createElement('tr');
  const label = document.createElement('th');
  label.scope = 'row';
  label.textContent = name;
  row.append(label);
  for (const hours of [booked, reported, calendar]) {
    const cell = document.createElement('td');
    cell.textContent = hours;
    if (hours !== booked) cell.className = 'discrepancy';
    row.append(cell);
  }
  return row;
}

function showHours(result, changed) {
  const {rooms, expected, entries, receipts, scenario, replays, status} = result;
  get('hour-rows').replaceChildren(...rooms.map(r => hourRow(r.room, r.booked, r.reported, r.calendar)));
  get('hour-total').replaceChildren(hourRow('Total', expected, receipts, entries));
  const clear = status === 'clear';
  const hours = clear ? rooms.reduce((sum,r) => sum + r.verified,0) : null;
  get('report-live').dataset.verified = String(clear);
  get('report-verdict').textContent = clear ? 'Verified · ' + hours + ' hours' : 'Hold the report';
  const reasons = {
    missing: replays ? 'The report counts ' + receipts + ' hours. Each retry adds a receipt. The studio still sold six hours, three in each room.'
      : 'The report says six hours. It counts S5 twice in Birch and misses S6 in Cedar. The calendar shows just five hours.',
    late: 'S6 is still within the delivery window. The five hours on the calendar may be a temporary count.',
    partial: 'The extract ends before S6. The visible five hours cannot establish how many sessions reached the calendar.',
    conflict: 'Both systems report six hours. S6 belongs in Cedar but appears in Birch. Confirm the room before publishing.',
    swapped: 'Three hours in each room looks right. S5 and S6 have each other’s rooms. Even a room-by-room total misses that mistake.',
    clean: 'Each of the six bookings has one receipt and one calendar entry in the agreed room.'
  };
  get('report-reason').textContent = reasons[scenario];
  get('report-rule').textContent = clear ? 'Count each confirmed booking once after checking its room and version.'
    : 'Publish only when every booking matches a complete calendar.';
  get('report-live').hidden = false;
  const link = new URL(location.pathname, location.href);
  link.searchParams.set('delivery',scenario);
  if (replays) link.searchParams.set('replays',replays);
  link.hash = 'room-hours';
  get('report-link').href = link.href;
  if (changed) {
    const current = new URL(location.href);
    current.searchParams.set('delivery',scenario);
    if (replays) current.searchParams.set('replays',replays);
    else current.searchParams.delete('replays');
    current.hash = 'integration';
    history.replaceState(history.state,'',current);
  }
}

function render(changed = true) {
  const result = investigate(scenario.value, attempts);
  const {rows, status, matched, expected, receipts, entries, graceMinutes} = result;
  const target = rows.find(row => row.id === 'S6');
  get('booking-check').replaceChildren(...rows.map(row => {
    const tr = document.createElement('tr');
    tr.dataset.state = row.state;
    if (row.receipts > 1) tr.className = 'repeat';
    for (const value of [row.id, row.expected, row.receipts, row.actual]) {
      const cell = document.createElement(tr.cells.length ? 'td' : 'th');
      if (!tr.cells.length) cell.scope = 'row';
      cell.textContent = value;
      tr.append(cell);
    }
    return tr;
  }));
  const copy = {
    hold: ['Recover one booking',
      'S5 has two receipts for one room. S6 has no room after ' + target.ageMinutes + ' minutes. Counting receipts hid the gap.',
      'The ' + graceMinutes + '-minute wait has passed. Approve a retry for S6 alone, then check the calendar again.'],
    wait: ['Wait for delivery',
      'S6 was confirmed ' + target.ageMinutes + ' minutes ago. The calendar has ' + graceMinutes + ' minutes to respond.',
      'Check again after that window. Retrying now could overlap the original delivery.'],
    incomplete: ['Refresh the extract',
      'The calendar extract ends before the last booking. A missing row in this file tells us nothing about delivery.',
      'Get a complete extract before approving any retry.'],
    review: result.scenario === 'swapped' ? ['Check both room assignments',
      'S5 and S6 have traded rooms. Each musician has a booking, but both rooms differ from the agreements.',
      'Confirm the two agreements with staff. Resending either booking could overwrite an intentional move.'] :
      ['Check the room with staff',
      'S6 booked ' + target.expected + '. The calendar shows ' + target.actual + '. All six bookings have receipts.',
      'A retry could overwrite a valid room change. Confirm the latest agreement before changing anything.'],
    clear: attempts ? ['All six bookings verified',
      attempts === 1 ? 'S6 now has one entry in Cedar. The other bookings stayed in place.' :
        'A second delivery produced another receipt, but S6 still has just one calendar entry.',
      'The calendar recognises the same booking and version (' + result.key + ') on every retry.'] :
      ['All six bookings verified', 'Each confirmation has one receipt and one matching calendar entry.', 'No recovery is needed.']
  }[status];
  get('match-count').textContent = status === 'incomplete'
    ? 'Incomplete extract · ' + entries + ' visible entries · ' + expected + ' bookings'
    : matched + ' of ' + expected + ' matched · ' + receipts + ' receipts · ' + entries + ' entries';
  get('integration-verdict').textContent = copy[0];
  get('integration-why').textContent = copy[1];
  get('integration-next').textContent = copy[2];
  get('investigate').dataset.status = status;
  showHours(result, changed);
  resend.hidden = scenario.value !== 'missing' || attempts === 2;
  resend.textContent = attempts ? 'Send the same request again' : 'Approve and resend S6';
}

function restart() {
  attempts = 0;
  render();
}
scenario.addEventListener('change', restart);
get('reset-check').addEventListener('click', () => {
  scenario.value = 'missing';
  restart();
  scenario.focus();
});
resend.addEventListener('click', () => {
  if (attempts >= 2 || scenario.value !== 'missing') return;
  attempts++;
  render();
  if (resend.hidden) get('reset-check').focus({preventScroll:true});
});
render(false);
get('investigate').hidden = false;
