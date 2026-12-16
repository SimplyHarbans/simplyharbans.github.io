import {reconcile} from '../invoice.mjs';
import {nok} from '../studio-workspace/source/shared/money.mjs';

// Only the fixed, fictional R-101 export is used here. Local imports in the
// separate pilot report must never change a shared scenario or its evidence.
export function study(report) {
  const [booking] = report.bookings;
  const [invoice] = report.invoices;
  const approvals = report.events.filter(e => e.type === 'approved' && e.request_id === 'R-101');
  const [first, last] = approvals;
  if (report.bookings.length !== 1 || report.invoices.length !== 1 ||
      booking.request_id !== 'R-101' || approvals.length !== 2 ||
      first.room !== 'Birch' || first.amount_minor !== 33000 ||
      last.room !== 'Cedar' || last.amount_minor !== 54000 ||
      last.room !== booking.room || last.slot !== booking.slot || last.customer_id !== booking.customer_id ||
      approvals.some(e => e.currency !== 'NOK') || booking.amount_minor !== last.amount_minor ||
      reconcile(report).status !== 'matched') throw Error('Unexpected R-101 recording');

  const approved = last.amount_minor;
  const bookings = {old:first.amount_minor, agreed:approved};
  const invoices = {...bookings, extra:approved + 1};
  function compare(order, bill) {
    if (!Object.hasOwn(bookings, order) || !Object.hasOwn(invoices, bill)) throw RangeError('Unknown price');
    const pair = reconcile({...report,
      bookings:[{...booking, amount_minor:bookings[order]}],
      invoices:[{...invoice, amount_minor:invoices[bill]}]
    });
    const agree = pair.status === 'matched';
    const difference = invoices[bill] - approved;
    const ok = agree && difference === 0;
    const verdict = ok ? 'Prices verified' : 'Hold the invoice';
    const detail = ok ? 'Both records match the band’s last approval.'
      : difference === 0 ? 'The invoice is correct. The booking still uses the old price.'
      : (agree ? 'Both records agree. ' : 'The records disagree. ') +
        'The invoice is ' + nok(Math.abs(difference)) + (difference < 0 ? ' too low.' : ' too high.');
    // The two external checkers have been run on exactly three of the six pairs.
    const recorded = ok ? 'original' : agree ? 'stale' : order === 'agreed' && bill === 'extra' ? 'invoice' : null;
    return {ok, agree, difference, verdict, detail, recorded};
  }
  return {approved, bookings, invoices, compare};
}

async function mount() {
  const get = id => document.getElementById(id);
  const panel = get('invoice-check');
  const response = await fetch(new URL('../pilot-report.json', import.meta.url));
  if (!response.ok) throw Error('Missing recording');
  const example = study(await response.json());
  const address = new URL(location.href);
  const select = (id, choices) => {
    const control = get(id + '-value');
    for (const [key, amount] of Object.entries(choices)) control.add(new Option(nok(amount), key));
    const value = address.searchParams.get(id);
    control.value = Object.hasOwn(choices, value) ? value : 'old';
    return control;
  };
  const booking = select('booking', example.bookings);
  const invoice = select('invoice', example.invoices);
  get('quote-value').textContent = nok(example.approved);
  function render(changed) {
    const result = example.compare(booking.value, invoice.value);
    panel.dataset.state = result.ok ? 'verified' : 'hold';
    get('check-verdict').textContent = result.verdict;
    get('check-detail').textContent = result.detail;
    const proof = get('review-evidence');
    proof.href = 'decision-study/' + (result.recorded ? '?case=' + result.recorded : '');
    proof.textContent = result.recorded ? 'See both recorded checks for these prices' : 'Compare three recorded test cases';
    if (changed) {
      const url = new URL(location.href);
      url.searchParams.set('booking', booking.value);
      url.searchParams.set('invoice', invoice.value);
      url.hash = 'microfrontends';
      history.replaceState(history.state, '', url);
    }
  }
  panel.addEventListener('change', () => render(true));
  get('correct-prices').onclick = () => {
    booking.value = invoice.value = 'agreed';
    render(true);
  };
  render(false);
  panel.hidden = false;
}

if (typeof document !== 'undefined') mount().catch(() => {
  document.getElementById('review-evidence').textContent = 'Live comparison unavailable. Open the recorded checks';
});
