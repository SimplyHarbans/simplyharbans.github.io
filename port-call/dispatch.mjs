import { calls, initial, decision } from './planner.mjs?v=3';

// Synthetic pickup alternatives agreed with the shipper. Never split a lot.
export const lots = [
  ['A1', 'Paper', 12, [0, 1, 2]], ['B2', 'Machinery', 20, [1]], ['C3', 'Glass', 18, [2]],
  ['D4', 'Timber', 8, [1]], ['E5', 'Ceramics', 10, [2]], ['F6', 'Textiles', 6, [1, 2]]
].map(([id, name, units, ports]) => ({ id, name, units, ports }));

const objectives = ['volume', 'orders'];
const disruptions = ['clear', 'withdraw', 'conflict', 'late'];

export function dispatch(incident = 'clear', objective = 'volume') {
  if (!disruptions.includes(incident) || !objectives.includes(objective)) throw Error('Invalid scenario');
  const state = initial('simulation');
  if (incident === 'withdraw') state.settings.SEGOT.rule = 'discharge';
  if (incident === 'conflict') state.settings.DKAAR.evidence = 'conflict';
  const capacity = calls.map(c => c.limit - c.base);
  if (incident === 'late') capacity[2] -= 12;

  // Physical space at a discharge-only or disputed stop cannot take a load.
  const loadable = calls.map((call, p) => decision({ ...state, quantity: 1 }, call.id).eligible ? capacity[p] : 0);
  const checks = lots.map(lot => calls.map((call, p) => {
    if (!lot.ports.includes(p)) return 'Outside pickup agreement';
    const d = decision({ ...state, quantity: lot.units }, call.id);
    if (!d.eligible) return d.title;
    return capacity[p] < lot.units ? 'Too little space' : 'Eligible';
  }));

  // Compare actual counts so one more shipment always wins under 'orders'.
  const secondary = objective === 'volume' ? 'orders' : 'volume';
  const compare = (a, b) => a[objective] - b[objective] || a[secondary] - b[secondary];

  // Re-solve with one shipment required to show the cost of moving it off the
  // waitlist. Each run has its own cache because that constraint changes the optimum.
  function solve({ greedy = false, required = -1 } = {}) {
    const cache = new Map();
    function visit(i, free) {
      if (i === lots.length) return { assignment: [], volume: 0, orders: 0 };
      const key = [i, ...free].join('/');
      if (cache.has(key)) return cache.get(key);
      const { units, ports } = lots[i];
      const candidates = ports.filter(p => checks[i][p] === 'Eligible' && free[p] >= units);
      if (i !== required) candidates.push(-1);
      let best = null;
      for (const p of candidates) {
        const tail = visit(i + 1, free.map((n, k) => k === p ? n - units : n));
        if (!tail) continue; // No feasible pickup for the required shipment.
        const next = {
          assignment: [p, ...tail.assignment],
          volume: tail.volume + (p < 0 ? 0 : units),
          orders: tail.orders + Number(p >= 0)
        };
        if (greedy) return next;
        // On a tie keep the first assignment in shipment and schedule order.
        if (!best || compare(next, best) > 0) best = next;
      }
      cache.set(key, best);
      return best;
    }
    return { plan: visit(0, loadable), states: cache.size };
  }

  const first = solve({ greedy: true }).plan;
  const { plan, states } = solve();
  const waitlist = lots.flatMap(({ id }, i) => plan.assignment[i] < 0
    ? [{ id, alternative: solve({ required: i }).plan }]
    : []);
  return { incident, objective, capacity, loadable, checks, first, plan, states, waitlist };
}
