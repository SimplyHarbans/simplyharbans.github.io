// One synthetic shipment. Counts are planned loads at each call, not vessel occupancy.
export const calls = [
  { id: 'NOOSL', name: 'Oslo', date: '14 Jun', time: '08:00', rule: 'discharge', base: 0, limit: 40 },
  { id: 'SEGOT', name: 'Gothenburg', date: '15 Jun', time: '06:00', rule: 'both', base: 48, limit: 68 },
  { id: 'DKAAR', name: 'Aarhus', date: '16 Jun', time: '09:30', rule: 'load', base: 32, limit: 62 }
];
export const voyage = 'NS-204';
export const rules = { discharge: 'Discharge only', both: 'Load & discharge', load: 'Load only' };
export const scenarios = { current: 'Current', missing: 'Missing', stale: 'Out of date', conflict: 'Conflicting' };
export const baseline = calls.reduce((sum, c) => sum + c.base, 0);
export const edition = 7;

export function initial(version) {
  return {
    version, port: calls[0].id, quantity: 12,
    settings: Object.fromEntries(calls.map(c => [c.id, { rule: c.rule, evidence: 'current' }])),
    phase: 'plan', history: [], order: null, receipt: null, retries: 0
  };
}

export function records(call, setting) {
  if (setting.evidence === 'missing') return [];
  const first = {
    source: 'Port notice', voyage, port: call.id, rule: setting.rule,
    edition: setting.evidence === 'stale' ? edition - 1 : edition
  };
  return setting.evidence === 'conflict'
    ? [first, { ...first, source: 'Terminal notice', rule: first.rule === 'discharge' ? 'load' : 'discharge' }]
    : [first];
}

export function assess(call, quantity, evidence) {
  const matches = evidence.filter(r => r.voyage === voyage && r.port === call.id);
  const current = matches.filter(r => r.edition === edition);
  const free = call.limit - call.base;
  const checks = [];
  function check(label, ok, detail) {
    checks.push({ label, ok, detail });
    return ok;
  }
  function result(code, title, reason) {
    return { code, title, reason, checks, free, eligible: code === 'eligible' };
  }
  const valid = Number.isInteger(quantity) && quantity >= 1 && quantity <= 99;
  if (!check('Cargo', valid, valid ? quantity + ' of a maximum 99.' : 'Enter a whole number from 1 to 99.')) {
    return result('quantity', 'Check the cargo size', 'Enter 1 to 99 whole containers.');
  }
  if (!check('Correct call', matches.length > 0, voyage + ' · ' + call.id)) {
    return result('missing', 'Permission is missing', 'The schedule shows a stop. There is no matching notice authorising a load here.');
  }
  if (!check('Current schedule', current.length > 0, 'Requires edition ' + edition + '.')) {
    return result('stale', 'Permission is out of date', 'The notice belongs to an older schedule. Get the current edition before using this call.');
  }
  if (!check('Consistent instructions', new Set(current.map(r => r.rule)).size === 1,
    current.length + ' current notice' + (current.length === 1 ? '' : 's') + '.')) {
    return result('conflict', 'The notices disagree', 'Two current notices give different instructions. Resolve the conflict before assigning cargo.');
  }
  const rule = current[0].rule;
  if (!check('Loading allowed', ['both', 'load'].includes(rule), rules[rule] ?? 'Unrecognised instruction')) {
    return rule === 'discharge'
      ? result('discharge', 'No loading in ' + call.name, 'The ship stops here to unload. Adding cargo would overstate the load forecast.')
      : result('unknown', 'Unknown permission', 'No recognised loading instruction.');
  }
  if (!check('Space at this call', quantity <= free, free + ' places available for ' + quantity + ' containers.')) {
    return result('space', 'Too little space in ' + call.name, 'Only ' + free + ' places remain. Keep the shipment together or change the quantity.');
  }
  return result('eligible', call.name + ' can load', 'The current notice permits loading. All ' + quantity + ' containers fit in the ' + free + ' available places.');
}

export function decision(state, port = state.port) {
  const call = calls.find(c => c.id === port);
  const setting = state.settings[port];
  if (!call || !Object.hasOwn(scenarios, setting.evidence) || !Object.hasOwn(rules, setting.rule)) {
    throw new Error('Invalid schedule or permission.');
  }
  const evidence = records(call, setting);
  return { call, evidence, ...assess(call, state.quantity, evidence) };
}

export function alternative(state) {
  const later = calls.slice(calls.findIndex(c => c.id === state.port) + 1);
  return later.find(c => decision(state, c.id).eligible);
}

function snapshot(state) {
  const d = decision(state);
  if (!d.eligible) throw new Error('Loading is blocked.');
  return {
    voyage, port: state.port, quantity: state.quantity, edition, evidence: d.evidence,
    before: d.call.base, after: d.call.base + state.quantity
  };
}

// Validate the whole reviewed request before acknowledging a retry or displaying
// a receipt. A malformed record must not be written back as a successful booking.
function verifiedReceipt(state) {
  const { order, receipt } = state;
  if (!order?.id || !receipt || JSON.stringify(order) !== JSON.stringify(receipt) ||
      JSON.stringify({ id: order.id, ...snapshot(state) }) !== JSON.stringify(receipt)) {
    throw new Error('Receipt does not match this forecast.');
  }
  return receipt;
}

// A client with an old review cannot submit it over a newer plan. Each transition
// runs after reading the latest record inside the same IndexedDB transaction.
export function transition(state, expected, action, version) {
  if (state.version !== expected) throw new Error('The plan changed in another tab. Reopen the latest plan.');
  if (action.type === 'reset') return initial(version);
  const next = { ...state, version };
  function log(text) {
    next.history = [...state.history, text];
    return next;
  }
  function requirePhase(phase) {
    if (state.phase !== phase) throw new Error('This step is no longer available.');
  }
  switch (action.type) {
    case 'edit': {
      requirePhase('plan');
      if (action.port !== undefined) next.port = action.port;
      if (action.quantity !== undefined) {
        if (!Number.isInteger(action.quantity) || action.quantity < 1 || action.quantity > 99) throw new Error('Invalid quantity.');
        next.quantity = action.quantity;
      }
      if (action.setting) next.settings = { ...state.settings, [next.port]: action.setting };
      const d = decision(next);
      const setting = next.settings[next.port];
      return log([d.call.name, next.quantity, rules[setting.rule], scenarios[setting.evidence], d.title].join(' · ') + '. Forecast unchanged.');
    }
    case 'review':
      requirePhase('plan');
      next.order = { id: version, ...snapshot(state) };
      next.phase = 'review';
      return log('Reviewed ' + state.quantity + ' at ' + decision(state).call.name + '. No forecast change.');
    case 'back':
      requirePhase('review');
      next.phase = 'plan';
      next.order = null;
      return log('Review discarded. No forecast change.');
    case 'commit': {
      requirePhase('review');
      const order = { id: action.id, ...snapshot(state) };
      if (JSON.stringify(state.order) !== JSON.stringify(order)) throw new Error('Review the exact plan again.');
      if (state.receipt) throw new Error('This shipment already has an allocation.');
      // The receipt is the allocation. Derive totals from it instead of incrementing
      // a second counter that could drift independently of the saved effect.
      next.receipt = order;
      next.phase = action.loseReply ? 'pending' : 'done';
      return log(action.loseReply ? 'Commit sent. Reply lost. Outcome unknown.' : 'Commit acknowledged. One allocation recorded.');
    }
    case 'retry':
      if (!['pending', 'done'].includes(state.phase) || action.id !== verifiedReceipt(state).id) {
        throw new Error('No matching operation to retry.');
      }
      next.phase = 'done';
      next.retries++;
      return log('Retry ' + next.retries + ' matched the saved receipt. No additional containers counted.');
    default:
      throw new Error('Unknown command.');
  }
}

// Never present the hidden write as a confirmed count before acknowledgement.
export function forecast(state) {
  const acknowledged = state.phase === 'done' ? verifiedReceipt(state) : null;
  const rows = calls.map(c => ({ ...c, count: c.base + (c.id === acknowledged?.port ? acknowledged.quantity : 0) }));
  return { rows, total: rows.reduce((n, c) => n + c.count, 0), receipt: acknowledged };
}

// Export only an acknowledged receipt, never the hidden result of a lost reply.
export function bookingReceipt(state) {
  const {receipt, total} = forecast(state);
  if (!receipt) throw new Error('Confirm the allocation before exporting.');
  return {
    schema: 'port-call.receipt.v1', synthetic: true, receipt,
    forecastBefore: baseline, forecastAfter: total, retries: state.retries
  };
}
