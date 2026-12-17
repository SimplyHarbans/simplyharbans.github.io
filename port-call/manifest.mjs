import { lots } from './dispatch.mjs?v=3';
import { calls, voyage } from './planner.mjs?v=3';

const legend = 'Synthetic scenario only. Port indices are zero-based. -1 means waitlist. Capacity includes unavailable stops. Loadable counts only permitted spaces. Each waitlist alternative requires that shipment to sail. Null means no eligible pickup.';

// The required shipment is part of the question. Different questions can
// produce identical plans, so it cannot be inferred from the assignments.
export function scenarioDocument(result, priority) {
  const entry = result.waitlist.find(item => item.id === priority);
  if (!entry) throw new Error('Select a waitlisted shipment.');
  const { alternative } = entry;
  const changes = alternative ? lots.flatMap(({ id }, i) => {
    const before = result.plan.assignment[i];
    const after = alternative.assignment[i];
    return before === after ? [] : [{ id, before, after }];
  }) : [];
  return {
    schema: 'port-call.what-if.v2', voyage, ports: calls.map(c => c.name), lots, ...result,
    priority, review: { status: alternative ? 'feasible' : 'blocked', changes }, legend
  };
}

// All labels and values come from the fixed fictional manifest and controls.
export function changedShipments(doc) {
  const place = port => port === -1 ? 'Waitlist' : doc.ports[port];
  return doc.review.changes.map(({ id, before, after }) => {
    const { name, units } = doc.lots.find(item => item.id === id);
    const action = before === -1 ? 'Load' : after === -1 ? 'Defer' : 'Move pickup';
    return { id, name, units, action, from: place(before), to: place(after) };
  });
}

export function changesCSV(doc) {
  if (doc.review.status !== 'feasible') throw new Error('A blocked priority has no replacement plan.');
  const rows = [
    ['Simulation', 'Voyage', 'Goal', 'Incident', 'Priority', 'Shipment', 'Cargo', 'Containers', 'Optimised', 'Proposed', 'Action'],
    ...changedShipments(doc).map(row => [
      'Fictional', doc.voyage, doc.objective, doc.incident, doc.priority,
      row.id, row.name, row.units, row.from, row.to, row.action
    ])
  ];
  return rows.map(row => row.map(value => '"' + String(value).replaceAll('"', '""') + '"').join(',') + '\r\n').join('');
}
