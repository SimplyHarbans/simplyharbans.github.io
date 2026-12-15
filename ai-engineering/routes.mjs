// Fictional schedules. Each message sets or withdraws one route at one stop.
// Only the proposed storage key changes between runs.
function apply(messages, key) {
  const rows = new Map();
  for (const message of messages) {
    const id = key === 'stop' ? message.stop : JSON.stringify([message.stop, message[key]]);
    if (message.withdraw) rows.delete(id);
    else rows.set(id, message);
  }
  return [...rows.values()].sort((a, b) => a.route.localeCompare(b.route));
}

// Compare every association, including the operator. Counting distinct routes
// would hide the obsolete row left behind after a reassignment.
function matches(rows, expected) {
  return rows.length === expected.length && rows.every(({route, operator}, i) =>
    route === expected[i][0] && operator === expected[i][1]);
}

export function reviewRoutes({key, order}) {
  if (!['stop', 'operator', 'route'].includes(key) || !['north', 'west'].includes(order)) {
    throw new RangeError('Choose a storage key and an arrival order.');
  }
  const north = {stop: 'Pier 7', route: 'North', operator: 'A'};
  const west = {stop: 'Pier 7', route: 'West', operator: 'B'};
  const sharedWest = {...west, operator: 'A'};
  const different = order === 'north' ? [north, west] : [west, north];
  const same = order === 'north' ? [north, sharedWest] : [sharedWest, north];

  // The expected schedules come from the route contracts, independently
  // of how the proposed key stores them or which update arrives first.
  const separate = [['North', 'A'], ['West', 'B']];
  const shared = [['North', 'A'], ['West', 'A']];
  const cases = [
    ['Different operators', different, separate],
    ['Same operator', same, shared],
    ['Reverse order', [...same].reverse(), shared],
    ['Retry first update', [...different, different[0]], separate],
    ['Withdraw West', [...same, {...sharedWest, withdraw: true}], [['North', 'A']]],
    ['Reassign North', [...different, {...north, operator: 'C'}], [['North', 'C'], ['West', 'B']]]
  ];
  const results = cases.map(([name, messages, expected]) => {
    const rows = apply(messages, key);
    return {name, pass: matches(rows, expected), routes: rows.map(row => row.route)};
  });
  const checks = results.map(({name, pass}) => ({name, pass}));
  return {
    different: results[0].routes,
    same: results[1].routes,
    checks,
    passed: checks.filter(check => check.pass).length,
    total: checks.length
  };
}
