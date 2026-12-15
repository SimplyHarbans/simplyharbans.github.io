export const demoRequest = Object.freeze({
  title:'Northbound rehearsal',
  musician:'Northbound ensemble',
  message:'Hi, could the seven of us rehearse at ten for a couple of hours? We’ll bring instruments and need step-free access.',
  start:'10:00',
  durationMinutes:120,
  people:7,
  stepFree:true,
});

export function demoDate(cases, from = new Date()) {
  const occupied = new Set(cases.map(item => item.date));
  const day = new Date(from);
  do { day.setDate(day.getDate()+1); } while (occupied.has(day.toLocaleDateString('en-CA')));
  return day.toLocaleDateString('en-CA');
}

// These cues describe the saved case. They never advance it.
export function demoCue(record, pending) {
  if (pending) return [5,'Check the booking attempt','The reply was intentionally interrupted. Check the result using the same reference before making another reservation.'];
  return ({
    REQUESTED:[2,'Make a room offer','Check capacity and step-free access. Offer an eligible room to get an exact total for the two-hour session.'],
    QUOTED:[3,'Record the exact agreement','Check the room, time and price. Record the fictional group’s acceptance of this offer before you book.'],
    APPROVED:[4,'Book and interrupt the reply','Save the approved booking, then deliberately interrupt the confirmation to see how recovery works.'],
    BOOKED:[6,'Compare both billing records','Try two records with the same wrong price. The accepted offer is the amount they both have to match.'],
    BILLING_HOLD:[7,'Correct the billing amounts','The desk held the synthetic invoice. Correct both records to the accepted price.'],
    READY:[8,'Sign off and close','Check the three matching amounts and close this rehearsal.'],
    CLOSED:[8,'Demonstration complete','This case has one booking and both billing records match the accepted price.'],
    CANCELLED:[null,'Request closed','This rehearsal ended without a booking. You can start another fictional request.'],
  })[record.status];
}

// Only unsubmitted guest edits belong to this tab. Persisted case records
// and booking recovery references remain shared across tabs.
export function guestEdits(name, edits) {
  const key = 'timbre.workspace.edits.v1.' + name;
  try {
    if (edits === null) sessionStorage.removeItem(key);
    else if (edits !== undefined) sessionStorage.setItem(key, JSON.stringify(edits));
    else return JSON.parse(sessionStorage.getItem(key));
  } catch {
    // Private browsing can make session storage unavailable.
  }
  return null;
}
