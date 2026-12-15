-- SQLite. Run with node --test report-hours.test.mjs from the repository root.
-- One studio, one selected day. A booking represents one hour. Each delivery
-- can generate another receipt. The calendar has its own independent rows.
-- Tables are loaded from the same scenarios as the browser demonstration.
WITH
ids AS (
  SELECT id FROM bookings UNION SELECT id FROM receipts UNION SELECT id FROM calendar
),
by_booking AS (
  SELECT ids.id, b.room,
    -- Aggregate each stream independently. Joining both streams first would
    -- multiply calendar rows by the number of receipts for the same booking.
    (SELECT COUNT(*) FROM calendar c WHERE c.id = ids.id) AS entries,
    (SELECT COUNT(*) FROM calendar c WHERE c.id = ids.id
      AND c.version = b.version AND c.room = b.room) AS matching_entries,
    (SELECT COUNT(*) FROM receipts r WHERE r.id = ids.id) AS replies,
    (SELECT COUNT(*) FROM receipts r WHERE r.id = ids.id
      AND r.version = b.version AND r.room = b.room AND r.ok = 1) AS matching_replies
  FROM ids LEFT JOIN bookings b ON b.id = ids.id
),
review AS (
  SELECT :complete = 1 AND EXISTS (SELECT 1 FROM bookings) AND NOT EXISTS (
    SELECT 1 FROM by_booking WHERE room IS NULL OR entries <> 1 OR matching_entries <> 1
      OR replies = 0 OR replies <> matching_replies
  ) AS publish
),
rooms AS (
  SELECT room FROM bookings UNION SELECT room FROM receipts UNION SELECT room FROM calendar
)
SELECT room,
  (SELECT COUNT(*) FROM bookings b WHERE b.room = rooms.room) AS booked,
  (SELECT COUNT(*) FROM receipts r WHERE r.room = rooms.room) AS reported,
  (SELECT COUNT(*) FROM calendar c WHERE c.room = rooms.room) AS calendar,
  CASE WHEN review.publish THEN
    (SELECT COUNT(*) FROM by_booking v WHERE v.room = rooms.room)
  END AS verified
FROM rooms CROSS JOIN review ORDER BY room;
