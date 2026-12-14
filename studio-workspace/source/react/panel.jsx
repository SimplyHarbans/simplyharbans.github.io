import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import report from '../shared/pilot-report.json';
import { readSnapshot, destinationIssue, rooms, slots } from '../shared/scheduling.mjs';
import { nok } from '../shared/money.mjs';
import { panelBridge } from '../shared/protocol.mjs';
import { readHandoff, handoffSchedule } from '../shared/handoff.mjs';
import '../shared/panel.css';

const desk = readHandoff(location.hash, new URLSearchParams(location.search).has('desk'));
window.addEventListener('hashchange', () => location.reload());
const snapshot = desk.record || desk.error ? null : readSnapshot(report);
const staffViewer = document.querySelector('meta[name="comparison-runtime"]')?.content === 'staff';
const embedded = window.parent !== window && new URLSearchParams(location.search).get('embedded') === '1';

function Planning({ booking }) {
  const [room, setRoom] = useState(rooms.includes(booking.room) ? booking.room : rooms[0]);
  const [slot, setSlot] = useState(booking.slot);
  const issue = destinationIssue(snapshot, booking, room, slot);
  return (
    <details>
      <summary>Planning comparison</summary>
      <div className="planning">
        <div className="columns">
          <label>Proposed room
            <select value={room} onChange={event => setRoom(event.target.value)}>
              {rooms.map(value => <option key={value}>{value}</option>)}
            </select>
          </label>
          <label>Proposed start
            <select value={slot} onChange={event => setSlot(event.target.value)}>
              {slots.map(value => <option key={value}>{value}</option>)}
            </select>
          </label>
        </div>
        <p className="note" role="status">{issue || `Draft only · ${room} at ${slot}. Check availability and price separately.`}</p>
      </div>
    </details>
  );
}

function BookingPanel() {
  const [id, setId] = useState(embedded ? null : snapshot.bookings[0].booking_id);
  const main = useRef(null);
  const bridge = useRef(null);
  useEffect(() => {
    bridge.current = panelBridge(main.current, next => {
      if (snapshot.bookings.some(item => item.booking_id === next)) setId(next);
    });
    return () => bridge.current.close();
  }, []);

  const booking = snapshot.bookings.find(item => item.booking_id === id);
  return (
    <main ref={main}>
      <h1>Booking review</h1>
      <p className="technology">React · recorded calendar</p>
      <div className="choices" role="group" aria-label="Recorded bookings">
        {snapshot.bookings.map(item => (
          <button key={item.booking_id} className="choice" aria-pressed={item.booking_id === id}
            onClick={() => { setId(item.booking_id); bridge.current?.select(item.booking_id); }}>
            <span>{item.room} · {item.slot}</span><span>{item.request_id}</span>
          </button>
        ))}
      </div>
      <div aria-live="polite">
        {booking ? (
          <dl>
            <div><dt>Booked room</dt><dd>{booking.room}</dd></div>
            <div><dt>Start</dt><dd>{booking.slot}</dd></div>
            <div><dt>Recorded amount</dt><dd>{nok(booking.amount_minor)}</dd></div>
            <div><dt>Booking ID</dt><dd><code>{booking.booking_id}</code></dd></div>
          </dl>
        ) : <p className="prompt">Select a booking to read its recorded terms and pass it to the invoice panel.</p>}
      </div>
      {booking && <Planning key={id} booking={booking} />}
      <p className="note">Planning drafts stay separate from the recorded booking. Customer approval requires separate evidence.</p>
    </main>
  );
}

function DeskBooking({ item }) {
  const timing = item ? handoffSchedule(item) : null;
  const main = useRef(null);
  useEffect(() => {
    const bridge = panelBridge(main.current, () => {});
    return () => bridge.close();
  }, []);
  return (
    <main ref={main}>
      <h1>Booking review</h1>
      <p className="technology">React · read-only booking snapshot</p>
      {item ? <>
        <div className="state">
          <h2>{item.room} · {item.start}</h2>
          <p>Approved quote · <strong>{nok(item.approvedOre)}</strong></p>
        </div>
        <dl>
          <div><dt>Rehearsal date</dt><dd>{timing.date}</dd></div>
          <div><dt>Start &amp; duration</dt><dd>{timing.start} · {timing.duration}</dd></div>
          <div><dt>Booking ID</dt><dd><code>{item.bookingId}</code></dd></div>
          <div><dt>Invoice ID</dt><dd><code>{item.invoiceId}</code></dd></div>
          <div><dt>Billing register</dt><dd>{item.recordedOre === null ? 'Not reviewed' : nok(item.recordedOre)}</dd></div>
        </dl>
        <p className="note">{item.recordedOre === null ? 'The reservation is confirmed. The finance amounts have not been reviewed.' : item.recordedOre === item.approvedOre
          ? 'The register reflects the approved price.'
          : 'The register differs from the accepted price. Reconcile it before closing the case.'}</p>
      </> : <p role="alert">Invalid handoff. Reopen the booking from the desk.</p>}
      <p className="note">Unsigned synthetic snapshot. Reopen from the workspace after a change. This view does not reserve a room or update its saved record.</p>
      {!embedded && <a href={staffViewer || item?.schema === 'timbre.handoff.v2' ? '../../workspace/' : '../../desk/'}>{staffViewer ? 'Return to staff workspace' : item?.schema === 'timbre.handoff.v2' ? 'Open public studio workspace' : 'Return to the desk'}</a>}
    </main>
  );
}

createRoot(document.getElementById('root')).render(
  desk.record || desk.error ? <DeskBooking item={desk.record} /> : <BookingPanel />
);

