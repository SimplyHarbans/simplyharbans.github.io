# Timbre Studio Workspace

Open a confirmed case in the [studio workspace](../workspace/) to compare its actual synthetic booking and finance records, or visit the [comparison](./index.html) directly for the earlier recorded shift.

## Compare the desk's three amounts

1. Reserve Cedar at NOK 540 and choose the billing scenario where both downstream rows report NOK 330.
2. Open the desk’s workspace link. Confirm the booking and invoice IDs in React and Angular. The invoice and register agree, but the quote differs by NOK 210. Angular holds the invoice and counts NOK 0 matched.
3. Correct the billing rows in the desk. Reopen the comparison and confirm the same IDs, now matched at NOK 540. Old links preserve the earlier snapshot.

The workspace appends a `#handoff=` URL fragment containing unpadded base64url UTF-8 JSON. The `?desk=1` marker keeps a truncated link from opening the recorded example. Each panel reads and validates the same fragment independently. Invalid snapshots display an error. The shell, React and Angular comparisons are read-only.

### Current workspace contract (version 2)

`timbre.handoff.v2` carries exactly ten fields (`schema`, `bookingId`, `invoiceId`, `room`, `date`, `start`, `durationMinutes`, `approvedOre`, `recordedOre` and `invoiceOre`). It supports Alder, Birch and Cedar on valid ISO calendar dates. Bookings start on the half hour from 08:00, last 60, 90, 120 or 180 minutes and finish by 23:00. The checker verifies the quote against the room’s hourly rate and duration. Identifiers must be paired. Reviewed amounts use nonnegative integers in units of NOK 0.01, up to NOK 999,999.99.

Both finance amounts may instead be null when the case has just been booked. React shows the actual reservation while Angular says “Awaiting finance review”. Missing amounts are never converted to zero or declared matched. A half-complete finance pair is invalid.

Both frameworks display the date, start and duration, including a 09:30/90-minute Alder booking at NOK 180. After comparison, the same booking ID can show matched records or a held price discrepancy. A corrected case needs a fresh snapshot link. Old links preserve the earlier comparison.

### Previous recordings (version 1)

`timbre.handoff.v1` still supports the original eight fields for two-hour Birch and Cedar bookings at 10:00 or 13:00. Both panels indicate that legacy snapshots omit the date. The standalone recorded-shift selection continues to work without a fragment.

The two-row checker compares the register and invoice. A separate comparison checks the approved amount. The snapshot carries no customer identity. The adapter uses one fixed synthetic customer for both rows, so this case cannot establish customer ownership. A link may persist in local history and can be edited. Use only fictional data. The signed-in desk owns its saved record.

## Run the published assets locally

From the repository root, serve the static files.

```sh
python3 -m http.server 8088 --bind 127.0.0.1
```

Visit `http://127.0.0.1:8088/studio-workspace/` to try the recorded shift.

1. Select **Cedar · 10:00** in React. Angular shows request **R-101**, the same booking ID and **Matched · NOK 540.00**.
2. Select **Add NOK 0.01** in Angular. The invoice copy rises to NOK 540.01 while the booking stays at NOK 540.00. Angular displays **Needs review · NOK 0.00 matched**. Repeating the action leaves the copy at NOK 540.01.
3. Select **Restore original** to match NOK 540.00 again.

The planning comparison in React also flags Birch at 10:00 as occupied in the recorded report.

A match checks agreement within the export. Use [Would you release this change?](../decision-study/) to compare a case where both records match at NOK 330.00 even though the Cedar offer was approved at NOK 540.00.

The static shell links to both independent pages. If one bundle fails to start, the other stays usable. If React is unavailable, select the recorded booking directly in Angular. A panel restarted through **Retry** receives the shell’s current selection.

## Rebuild independently

Use Node 24 and npm. Each command pair can run independently from this repository root and needs only its own lockfile and the shared source directory.

```sh
(cd studio-workspace/source/react && npm ci && npm run build)
(cd studio-workspace/source/angular && npm ci && npm run build)
node --test studio-workspace/source/shared/*.test.mjs
```

- React 19 bundles with esbuild to `studio-workspace/booking/`. Angular 21 uses the Angular CLI application builder with ahead-of-time template compilation and emits to `studio-workspace/invoice/`.
- The prebuilt assets are checked in. Pages needs no build step, npm registry, CDN, server API or external fonts to run the section. All browser paths are relative.
- For the recorded shift, the shell embeds the two documents and relays a booking ID using `timbre.workspace.v1` messages. It checks the message origin and frame, then each panel resolves the ID against its own bundled copy of the same fixture. There are no cross-framework runtime imports. A panel failure does not block its peer.

## Sources and scope

- `source/shared/pilot-report.json` and `invoice.mjs` are unchanged copies from website revision [`d220c026`](https://github.com/SimplyHarbans/simplyharbans.github.io/tree/d220c026f4f1b74f6179383a94e2a01a7c1ea17f). The report SHA-256 is `2bf2c3960b1471b2938cf5b93fb07c2f3273767e8ce58fc602c46cd1438e1353`.
- `source/shared/scheduling.mjs` is copied from the scheduling review [`25f91c7`](https://github.com/SimplyHarbans/studio-schedule-review/blob/25f91c7358e6354e84e84d81141c28bcb785b72e/src/timbre-review.js). The preview uses its checks for supported rooms and times, unchanged offers and observed conflicts. It does not quote a new price or establish live availability.
- Angular checks the entire export even when displaying one booking, so reused request or invoice IDs remain exceptions. The copy changes only the selected invoice amount. The fixture is a recorded shift with an invoice export. Agreement cannot establish invoice registration, payment, calendar authority or customer consent.

[Recorded shift desktop and phone verification](./evidence/README.md)


## Current acceptance evidence

The React 19 and Angular 21 builds reproduce the checked-in assets independently. The Angular build adds a short SHA-256 digest to the script URL so that changing the bundle updates the cache key.

`node --test studio-workspace/source/shared/*.test.mjs` passes 13 tests. The v2 additions cover a 90-minute Alder booking, fractional-hour Birch pricing, a three-hour Cedar booking, the latest valid finish, leap-day validity, unreviewed finance, two stale agreeing amounts, malformed dates and times, wrong quote prices, partial finance, duplicate keys and truncated handoffs. The suite also covers v1 and the recorded export.

With the repository’s Playwright dependency and Chromium installed, run `node --test studio-workspace/evidence/recorded-browser.cjs` to check the published panels. It tests the recorded invoice change, restoration and read-only desk snapshot.

## Packaged Spring viewer

Run `node studio-workspace/sync-spring.mjs` from the portfolio repository, or provide a destination directory as its first argument. This copies only the required, independently built runtime assets to the sibling Spring application’s `static/comparison/` folder. `--check` verifies exact content and the deterministic SHA-256 manifest without rewriting files. Framework sources, lockfiles and builds remain canonical here.

The staff copy changes the runtime marker and return navigation and omits links to the public release review. Its shell and two standalone applications use explicit `index.html` routes and relative assets. The server protects every asset with staff authentication. Only the two child-frame routes allow framing by the same origin. Angular’s component heading style is external CSS and no base element is needed, so the application does not require inline-style or inline-script permissions. Opening a comparison does not call the public portfolio or a CDN.

The independent browser review completed a new 90-minute Alder case at 13:00. The actual React and Angular builds showed matching booking identifiers, 17 December 2026, 90 minutes and NOK 180 matched. This verifies a case outside the old v1 room/duration restrictions. The operator UI also passed the narrow 320px frame (305px content width with scrollbar) without horizontal overflow; filling finance inputs preserved BOOKED until Compare. No adoption or production usage is inferred from this review.
