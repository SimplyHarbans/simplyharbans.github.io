# Timbre studio workspace

A coordinator-facing workflow for a fictional rehearsal studio: a request queue, room offers, recorded musician approval, reservations, recoverable confirmation, invoice review and final sign-off. A request can be reopened from the queue after reload. Several requests and overlapping dates and times are supported.

[Run the guided booking](https://simplyharbans.github.io/workspace/#/demo) · [Guest rules](adapter.mjs) · [Browser test](evidence/guided-browser.cjs) · [Check a sample export](evidence/acceptance/README.md)

## Two runtimes, one rehearsal workflow

`index.html` selects the adapter using its runtime meta element. The packaged Spring desk uses `spring`. The public portfolio desk uses `guest`. They share the adapter design and rehearsal workflow for requests, offers, explicit approval, booking recovery and billing review. The public presentation has moved ahead of the Spring package. Its app, styles and branding differ, and `demo.mjs` and the guided route are guest-only.

| Capability | Spring workspace | Public guest demonstration |
| --- | --- | --- |
| Identity | Staff authentication and Spring Security session | Clearly labelled guest; no simulated login |
| Storage | Authoritative server cases and decision history | This device’s browser storage |
| Initial requests | An empty workspace for each staff account | A new fictional request in the guide, or a blank desk or two samples through Requests |
| Room and price decisions | Server supplied and checked | Local demonstration rules, using integer øre |
| Booking recovery | Stable operation UUID retained before POST, server replay and recovery | Same visible journey, with local persisted records |
| AI suggestion | Optional configured Spring AI provider; human review required | Recorded Spring AI replay with explicit draft acceptance and provenance. No live inference |
| Approval | Coordinator records the named musician’s acceptance | Same explicit meaning |
| Payments and external bookings | Synthetic records; no charge or external calendar write | Synthetic records; no charge or external calendar write |

The normal flow is primary. Deliberate conflicts, a lost booking reply and wrong finance prices are secondary controls. A changed room invalidates the previous approval. Sign-off is allowed only when the studio register and invoice both match the accepted agreement. Before the first comparison, “Fill with the agreed amount” fills the form without saving or signing off; the coordinator must still compare. A correction mutation is available only for an invoice already on hold, in both runtimes.

The UI preserves a booking operation reference before sending the request. A network error, deliberate lost reply, or malformed successful reply presents recovery instead of encouraging a fresh reservation. A definitive rejection clears that pending reference. The server remains authoritative in staff mode.

Guest request drafts and unsubmitted billing edits use session storage in the current tab when available. Restored requests require a fresh review. Billing edits are tied to a single case revision and cannot authorize sign-off. The saved case remains unchanged until comparison. A newer revision supersedes earlier drafts.

## React and Angular handoff

Every confirmed booking can open the independently built React booking and Angular finance panels with a `timbre.handoff.v2` snapshot. All three rooms, valid dates, half-hour starts and supported durations carry their actual terms. An unreviewed invoice carries two null finance amounts and is explicitly shown as awaiting review; it cannot become a fabricated match. Existing version 1 links remain supported by the panels.

The panels are read-only comparisons of that snapshot. They do not mutate the authoritative case. The interface and guide state this boundary; a snapshot handoff is not represented as shared live server state. Public guest links stay on the current site, so the same viewer can be checked in a preview. The signed-in server opens its protected same-origin comparison in a separate tab; the original server case remains the place to make changes. All viewer assets are packaged with Spring, so that comparison needs no public-site request. The canonical framework builds and their sync script remain in the portfolio repository. No customer identity or original message is put into the URL fragment.

## Routes and accessibility

Hash routes provide Requests, Schedule, New request, Case detail and Studio guide views. Controls have associated labels, visible focus states, semantic buttons and status announcements. A skip link focuses the current view without changing the route. Navigation clears previous announcements. The stylesheet handles desktop and narrow screens down to 320px, with wrapping guards for entered names and prices. There are no third-party runtime assets or inline scripts/styles in the operator interface.

## Reproducible business journey

From this directory run:

```sh
node adapter-journey.test.mjs
```

The test uses fresh in-memory browser storage and verifies an independently specified business scenario: Birch at NOK 330, approval, conflict, Cedar at NOK 540, fresh approval, a committed booking whose reply is lost, reload, replay of the same operation without a duplicate booking or audit event, two matching NOK 330 finance records held against the accepted NOK 540, correction and close. It also verifies correction is rejected before comparison and after records already match, and a 09:30/90-minute Alder request at NOK 180, overlapping room rejection, idempotent request creation, cancellation and invalid request handling.

This test exercises the guest adapter’s decisions and persisted state. It is not a browser layout or server durability test. The Spring API and restart checks are maintained in the intake application.

## Review record — 14 December 2026

The independent portfolio reviewer completed the actual browser guest journey: open the demonstration, open Northbound, offer Birch at NOK 330, record approval, confirm the booking, enter NOK 330 in both finance records, compare, sign off and inspect the history. That normal journey passed. The desktop presentation was independently reviewed in the managed preview.

The child UI agent attempted an automated Playwright run, but the container’s Chromium executable was absent; that attempt is not counted as a browser pass. The checked-in adapter test passed. The independent reviewer also measured the 320px frame with its visible scrollbar: both body width and scroll width were 305px, with no horizontal overflow. The narrow Alder case at 13:00 for 90 minutes preserved BOOKED when the two finance inputs were filled with 180.00, then became READY only after Compare. Its link opened the actual React and Angular builds with matching booking identifiers, the date 17 December 2026, the 90-minute duration and NOK 180 matched. Authenticated server browser acceptance is recorded by the coordinating reviewer separately. No screenshots or synthetic usage metrics are claimed by this document.

An independent review found the initial finance shortcut incorrectly called the correction action before comparison. That was corrected: the shortcut now only fills the two inputs, the Compare action remains required, and guest correction uses the same hold-only rule as the Java service. The checked-in business test covers both the normal comparison and held-invoice correction paths.

## Shared case export contract

New guest cases use the same typed lifecycle vocabulary as the Java workspace: `request_created`, `quote_created`/`quote_revised`, `room_conflict`, `approval_recorded`, `booking_committed`, `reply_interrupted`, `billing_held`/`billing_matched`, `billing_corrected`, `case_closed` and `request_cancelled`. The actor remains explicitly `Guest coordinator`. This common format does not turn local guest state into authenticated server evidence.

Each accepted action advances one revision. A deliberate interrupted-reply marker belongs to its booking action; recovery reads and exact booking retries change neither revision nor history. Current quote, approval and booking timestamps belong to their corresponding decision events. The case update time contains the final event. A replacement quote is labelled revised based on prior quote history even when a simulated conflict cleared the current quote.

The independent Python workspace reviewer passed fresh exports from the actual guest adapter for both a normal 90-minute Alder case (six events, six revisions, NOK 180) and a replacement/lost-reply Cedar case (11 events, 10 revisions, NOK 540). This proves internal consistency under the independent tariff; it does not authenticate identity, musician consent or payment.

To generate fresh exports while running the checked-in test:

```sh
TIMBRE_GUEST_EXPORT_DIR=/tmp/timbre-guest-review node adapter-journey.test.mjs
```

Pass `guest-closed-normal.json` and `guest-closed-interrupted.json` from that directory to the independent checker linked in the product. Existing locally stored histories were not rewritten or erased by this change.

## Guided guest demonstration

Open `workspace/#/demo` from the portfolio. The guide starts a fictional seven-person request and follows its saved case through the existing offer, approval, booking, recovery and billing actions. Progress comes from the case and its pending booking reference. Reloading the case URL keeps that reference. While confirmation is pending, the desk shows only decisions through approval and withholds the booking from the calendar. Recovery or a successful retry makes the original booking and full saved history visible. From the guided request, **Skip guidance, keep this case** opens the same record in the normal desk. **Restart demo** offers a new case and leaves previous requests in the queue. The guest guide uses manual review and stores fictional data on this browser.

### Automated browser acceptance

From the repository root with Node 24 and standard Chromium system libraries:

```sh
npm ci --ignore-scripts && npm exec --offline -- playwright install chromium --only-shell && npm run test:guided
```

The check starts its own loopback server on an available port. Chromium uses a fresh browser context for each viewport, blocks non-local requests, and closes along with the server after the run. It uses Tab and Enter with reduced motion at 320 × 740, 390 × 844 and 1440 × 1000. The first screen must contain the enterprise AI statement, full SDI heading, Studio, Logistics and CV links, with no horizontal overflow and buttons at least 48 px high.

The suite checks the fictional request and NOK 540 Cedar offer, the pending case across reload, history, schedule and search, then recovery or same-attempt retry. It compares the full booking, approval, revision and events before and after recovery. It exercises the NOK 330 billing hold, correction, closure, Back, a stale edit from another tab, and restart without changing the prior closed case or an unrelated request.

Portfolio CI runs this check on pushes and pull requests. The ignored `test-results/guided-demo/` directory holds the revision, browser configuration and results as JSON, with a screenshot and trace when a viewport check fails and the browser can capture them. CI retains uploaded evidence for seven days. The runner records test cancellation before waiting for cleanup and bounds how long it waits for diagnostics and teardown. A process kill or job cancellation can interrupt capture or upload. The check covers the static guest workflow in Chromium with emulated viewports. It does not exercise the deployed site, staff authentication, server persistence, live inference or physical devices.

The [320 px homepage](evidence/home-phone.webp), [pending confirmation](evidence/pending-phone.webp), [resolved confirmation](evidence/recovered-phone.webp), [billing hold](evidence/billing-hold-phone.webp) and [desktop sign-off](evidence/completed-desktop.webp) are prior review captures.


## Reproduce the cross-repository check

The guided guest journey downloads a fresh full case at each viewport. After one clean browser run, with timbre-acceptance checked out at 3a0ddaf4552f820bcaa41f482f4176347c78068a in a sibling directory, run the following command.

```sh
python3 scripts/verify_exports.py ../timbre-acceptance/workspace-review/check_workspace.py
```

Run from the portfolio root. The script checks the verifier digest before invoking it. It requires PASS for each downloaded case and HOLD after changing all three billing amounts to NOK 330. These are synthetic consistency tests. A successful result says nothing about real consent or payment.

The optional model intake replays the eleven recorded pairs from [the recorded runs](../desk/inference.mjs). Only a grounded draft with supporting phrases and matching exported fields can be accepted. The guest adapter checks the example, model, original text and proposed fields before it records model provenance. The coordinator supplies the rehearsal date and duration. There is no inference service on GitHub Pages.
