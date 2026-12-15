// One fictional STUDIO calendar and one complete batch of confirmed bookings.
// Each receipt acknowledges one delivery. A separate calendar read verifies its effect.
const keyOf = ({id, version}) => id + ':v' + version;
const same = (a, b) => a.id === b.id && a.version === b.version && a.room === b.room;
const label = value => typeof value === 'string' && value.trim().length > 0;
const minutes = value => Number.isSafeInteger(value) && value >= 0;

function group(records) {
  if (!Array.isArray(records)) throw new TypeError('Expected a list of records');
  for (const r of records) {
    if (!label(r?.id) || !label(r.room) || !Number.isSafeInteger(r.version) || r.version < 1)
      throw new TypeError('Invalid booking identity, room or version');
  }
  const groups = new Map();
  for (const record of records) {
    if (!groups.has(record.id)) groups.set(record.id, []);
    groups.get(record.id).push(record);
  }
  return groups;
}

export function reconcile({bookings, receipts, calendar, graceMinutes = 5, complete = true}) {
  const source = group(bookings), acks = group(receipts), entries = group(calendar);
  if (typeof complete !== 'boolean' || !source.size || source.size !== bookings.length || !minutes(graceMinutes) ||
      bookings.some(b => !minutes(b.ageMinutes))) throw new Error('Invalid booking batch');

  const ids = new Set([...source.keys(), ...acks.keys(), ...entries.keys()]);
  let duplicates = 0;
  const rows = [...ids].sort().map(id => {
    const [booking] = source.get(id) ?? [];
    const replies = acks.get(id) ?? [], targets = entries.get(id) ?? [];
    const distinct = new Set(replies.map(r => JSON.stringify([r.version, r.room])));
    duplicates += replies.length - distinct.size;

    // Even a matching receipt cannot excuse a second entry or a conflicting receipt.
    let state = 'conflict';
    if (!complete) state = 'unknown';
    else if (booking && !replies.length && !targets.length)
      state = booking.ageMinutes < graceMinutes ? 'waiting' : 'missing';
    else if (booking && targets.length === 1 && same(booking, targets[0]) &&
             replies.length && replies.every(r => same(booking, r) && (r.ok === undefined || r.ok === true)))
      state = 'matched';

    const actual = targets.map(r => r.version === booking?.version ? r.room : r.room + ' v' + r.version);
    return {
      id, expected:booking?.room ?? 'No booking', actual:actual.sort().join(', ') || 'No entry',
      state, receipts:replies.length, version:booking?.version ?? null, ageMinutes:booking?.ageMinutes ?? null
    };
  });
  const count = state => rows.filter(r => r.state === state).length;
  const status = !complete ? 'incomplete' : count('conflict') ? 'review' : count('missing') ? 'hold' : count('waiting') ? 'wait' : 'clear';
  return {
    expected:bookings.length, receipts:receipts.length, matched:count('matched'), duplicates,
    entries:calendar.length, status, graceMinutes, complete, rows
  };
}

// The same approved command can be delivered again. A fresh check blocks changes
// to its payload, newly conflicting records and retries inside the grace period.
export function replay(batch, approval) {
  const check = reconcile(batch);
  const booking = batch.bookings.find(b => keyOf(b) === approval?.key);
  if (approval?.approved !== true || !booking || approval.room !== booking.room)
    throw new Error('Approval required for this exact booking');
  const row = check.rows.find(r => r.id === booking.id);
  // A second recovery must not erase the first command's identity.
  const prior = batch.recoveries ?? [];
  const retry = row.state === 'matched' && prior.some(r => same(booking, r));
  if (check.status === 'review' || (row.state !== 'missing' && !retry))
    throw new Error('Unsafe replay');

  const {id, room, version} = booking;
  const receipt = {id, room, version};
  const existing = batch.calendar.find(entry => keyOf(entry) === approval.key);
  return {
    ...batch,
    recoveries:retry ? prior : [...prior, {...receipt}],
    calendar:existing ? batch.calendar : [...batch.calendar, {...receipt}],
    receipts:[...batch.receipts, receipt]
  };
}

// A positive count represents the operator approving S6 and submitting that
// command once or twice. Each run reconstructs the same isolated local fixture.
export function studioBatch(scenario = 'missing', replays = 0) {
  if (!['missing', 'late', 'conflict', 'swapped', 'partial', 'clean'].includes(scenario)) throw new Error('Unknown scenario');
  if (![0, 1, 2].includes(replays) || (replays && scenario !== 'missing')) throw new Error('Invalid replay count');

  const bookings = ['Birch', 'Cedar', 'Birch', 'Cedar', 'Birch', 'Cedar'].map((room, i) => ({
    id:'S' + (i + 1), room, version:1, ageMinutes:i === 5 && scenario === 'late' ? 2 : 12
  }));
  const calendar = bookings.slice(0, ['late','missing','partial'].includes(scenario) ? 5 : 6)
    .map(({id, room, version}) => ({id, room, version}));
  if (scenario === 'conflict') calendar[5].room = 'Birch';
  if (scenario === 'swapped') [calendar[4].room, calendar[5].room] = [calendar[5].room, calendar[4].room];
  const receipts = calendar.map(entry => ({...entry}));
  if (scenario === 'missing') receipts.push({...receipts[4]});

  let batch = {bookings, receipts, calendar, complete:scenario !== 'partial'};
  const target = bookings[5];
  const key = scenario === 'missing' ? keyOf(target) : null;
  for (let i = 0; i < replays; i++)
    batch = replay(batch, {approved:true, key, room:target.room});

  return batch;
}

// Every booking in this fixture lasts an hour. The report counts the room
// requested, each acknowledgement and the actual calendar entry separately.
export function investigate(scenario = 'missing', replays = 0) {
  const batch = studioBatch(scenario, replays);
  const check = reconcile(batch);
  const key = scenario === 'missing' ? keyOf(batch.bookings[5]) : null;
  const rooms = [...new Set(batch.bookings.map(row => row.room))].map(room => {
    const hours = records => records.filter(row => row.room === room).length;
    return {room, booked:hours(batch.bookings), reported:hours(batch.receipts),
      calendar:hours(batch.calendar), verified:check.status === 'clear' ? hours(batch.bookings) : null};
  });
  return {...check, scenario, replays, key, rooms};
}
