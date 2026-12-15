import {investigate} from './integration.mjs';

const get = id => document.getElementById(id);
const scenario = get('delivery-scenario');
const resend = get('retry-booking');
let attempts = 0;

function render() {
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
    review: ['Check the room with staff',
      'S6 booked ' + target.expected + '. The calendar shows ' + target.actual + '. All six bookings have receipts.',
      'A retry could overwrite a valid room change. Confirm the latest agreement before changing anything.'],
    clear: attempts ? ['All six rooms verified',
      attempts === 1 ? 'S6 now has one entry in Cedar. The other bookings stayed in place.' :
        'A second delivery produced another receipt, but S6 still has just one calendar entry.',
      'The calendar recognises the same booking and version (' + result.key + ') on every retry.'] :
      ['All six rooms verified', 'Each confirmation has one receipt and one matching calendar entry.', 'No recovery is needed.']
  }[status];
  get('match-count').textContent = matched + ' of ' + expected + ' matched · ' + receipts + ' receipts · ' + entries + ' entries';
  get('integration-verdict').textContent = copy[0];
  get('integration-why').textContent = copy[1];
  get('integration-next').textContent = copy[2];
  get('investigate').dataset.status = status;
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
  scenario.focus({preventScroll:true});
});
resend.addEventListener('click', () => {
  if (attempts >= 2 || scenario.value !== 'missing') return;
  attempts++;
  render();
  if (resend.hidden) get('reset-check').focus({preventScroll:true});
});
render();
get('investigate').hidden = false;
