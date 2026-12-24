# Harbans Singh Grewal

Technical Lead & Solutions Architect · Forward Deployed Engineering · Oslo, Norway

I lead engineering teams from the first customer conversation through release and recovery. Over 12+ years I’ve delivered logistics, aviation, insurance and banking systems.

Available for EU/UK client visits and business trips. No relocation.

[Portfolio](https://simplyharbans.github.io/) · [One-minute overview](https://simplyharbans.github.io/#overview) · [Full CV](https://simplyharbans.github.io/cv/) · [Two-page PDF](https://simplyharbans.github.io/Harbans-Grewal-CV.pdf?v=20261224-cb0041e9) · [Engineering stack](https://simplyharbans.github.io/#stack) · [AI engineering](https://simplyharbans.github.io/ai-engineering/) · [AI experiments](https://simplyharbans.github.io/lab/) · [Field guide](https://simplyharbans.github.io/field-guide/)

**Follow a decision from the business rule to the test**

- **Client delivery** · [How a planner’s workbook became a forecast API](https://simplyharbans.github.io/work/wallenius-wilhelmsen/#section-4) and [why I chose a forward fix for a shared port call](https://simplyharbans.github.io/work/wallenius-wilhelmsen/#section-3).
- **Applied AI** · [Test a prompt rollback](https://simplyharbans.github.io/studio-ai/#rollback). Both prompts passed the original test. [Run the Python comparison](#compare-two-prompts) to identify two requests the earlier version missed.
- **Hands-on systems** · [Try three browser demos](#three-live-demos) or [run the engineering checks](#review-the-engineering-in-five-minutes) without an API key.

## What failed while every service health check was green?

I architected and built **[Software Delivery Intelligence](https://simplyharbans.github.io/ai-engineering/)** for my work as a Technical Lead. Its AI agents found and resolved multiple integration failures. They examined 13 integration paths and checked what receiving applications actually saved. That exposed rejected bookings, gaps in schedules and missing tracking updates before customers reported them.

- **[Independent AI review](https://simplyharbans.github.io/ai-engineering/#independent-review).** After 4,857 checks passed, a reviewer found that the system could still accept a browser response from a previous page or a retry past its deadline. I held the release until fresh reviewers verified both fixes.
- **Production.** I led numerous critical production hotfixes, coordinating releases with system owners across regions. I verified that new schedules preserved both voyages at a shared port call and that a separate fix stopped the system from counting the same equipment twice.
- **Performance.** A regional forecast request fell from about two minutes to 2.9 seconds on Test data. All 69,888 weekly values matched the baseline. Separate database queries confirmed the two new totals.

[Client case](https://simplyharbans.github.io/work/wallenius-wilhelmsen/) · [Architecture](https://simplyharbans.github.io/ai-engineering/#architecture) · [How a missed defect changed review](https://simplyharbans.github.io/ai-engineering/#fieldwork)

### Review the engineering in five minutes

Start with the [wrong equipment on the right build](https://simplyharbans.github.io/ai-engineering/?gate=wrong#release-check). Both the expected forecast and the actual response show one available unit. Only one identifies the equipment a planner can promise. Switch to [a stale response](https://simplyharbans.github.io/ai-engineering/?gate=stale#release-check) and then to [a verified result](https://simplyharbans.github.io/ai-engineering/?gate=ready#release-check).

Clone the repository and run the decisions with Node.js 24 and Python 3.11 or newer. This focused suite needs no API keys, browser installation or running model.

```sh
git clone --depth 1 https://github.com/SimplyHarbans/simplyharbans.github.io.git
cd simplyharbans.github.io
npm run test:decisions
```

| Question | Implementation | Independent check |
| --- | --- | --- |
| Can we trust this observation? | [Release decision](ai-engineering/release.mjs) | [Stale, late, missing and incorrect results](sdi.test.mjs) |
| Can the previous version still save this schedule? | [Two routes at one stop](ai-engineering/routes.mjs) | [SQLite comparison and recovery](routes.test.mjs) |
| Did a prompt revision help both languages? | [Recorded results](https://simplyharbans.github.io/studio-ai/#language-results) | [Recomputed metrics and altered recordings](studio-ai.test.mjs) |
| What if every billing field agrees on the wrong price? | [Booking and invoice](workspace/billing.mjs) | [Separate tariff and history checks in CI](workspace/evidence/acceptance/README.md) |

[Full CI results](https://github.com/SimplyHarbans/simplyharbans.github.io/actions/workflows/portfolio.yml) · [Build and run locally](#build-and-check)

### Compare two prompts

The Spring AI service drafts booking details for staff. On the 16 fictional enquiries used for tuning, both prompts met the minimum of four correct drafts and withheld every unsuitable request. I added a check that pairs each result with the same enquiry in the previous run. A new success cannot cancel out a lost one.

From the repository root, use Python 3.11+ with the standard library. The first command checks the revision. The second deliberately returns exit code 1 to demonstrate the rollback.

```sh
python3 scripts/compare_runs.py
python3 scripts/compare_runs.py --baseline studio-ai/live-evaluation.json --candidate studio-ai/first-review.json
```

| Recorded comparison | Improved | Regressed | Unchanged | Decision |
| --- | ---: | ---: | ---: | --- |
| [First → revised](https://simplyharbans.github.io/studio-ai/#prompt-check) | 2 | 0 | 14 | Pass |
| [Revised → first](https://simplyharbans.github.io/studio-ai/#rollback) | 0 | 2 | 14 | Hold |

Inspect the [English request](https://simplyharbans.github.io/studio-ai/?case=probe-01&run=first-review#traces) and [Norwegian request](https://simplyharbans.github.io/studio-ai/?case=probe-02&run=first-review#traces). In both cases the first reviewer rejected a valid proposal. Two other Norwegian messages still need manual entry. A pass here covers the tuning set only. Staff must approve each booking.

The [comparator](scripts/compare_runs.py) prints JSON and exits with `0` for a pass, `1` for a hold or `2` for invalid or incompatible evidence. Use `--fixtures` to supply another labelled set. Both full v1 receipts must match its digest and use the same model. The checker validates coverage, stage outcomes, timings and totals. It relies on the original evaluator for field correctness because the receipts omit draft values. [Tests](eval-gate.test.mjs) include a higher score that hides a regression, provider downtime and altered inputs.

### Try the decisions with fictional data

[Review a change to a shared stop](https://simplyharbans.github.io/ai-engineering/#route-review) · [Implementation](ai-engineering/routes.mjs) · [Independent SQLite tests](routes.test.mjs)

Two routes share a stop. A proposed fix passes when different operators run the routes. What happens when one operator runs both? Change how each record is identified and reverse the updates. Six checks cover collisions, retries, withdrawal and reassignment. Now [roll back the writer](https://simplyharbans.github.io/ai-engineering/?key=route&first=west&writer=rollback#route-recovery) and see what happens to the other route when one service runs late.

[Investigate six studio bookings](https://simplyharbans.github.io/ai-engineering/#integration) · [Matching and recovery code](ai-engineering/integration.mjs) · [Tests](integration.test.mjs) · [Why totals mislead](https://simplyharbans.github.io/blog/receipt-gap/)

The fictional studio has six bookings and six receipts. Only five bookings reached the calendar. [Retry the missing one twice](https://simplyharbans.github.io/ai-engineering/?delivery=missing&replays=2#room-hours) and the calendar is correct, but the report now claims eight hours sold. [Swap two rooms](https://simplyharbans.github.io/ai-engineering/?delivery=swapped#room-hours) and every total agrees while two musicians still have the wrong room.

[SQL reconciliation](ai-engineering/report.sql) · [Compare SQLite with the browser calculation](report-hours.test.mjs) · [Test the five agent design decisions](https://simplyharbans.github.io/ai-engineering/#architecture)

## Three live demos

Each [demo](https://simplyharbans.github.io/#demos) runs in your browser with fictional records.

| Try it | Your decision |
| --- | --- |
| [Timbre Studio](https://simplyharbans.github.io/workspace/#/demo) | The register and invoice both say NOK 330. [Check both against the NOK 540 agreement](https://simplyharbans.github.io/engineering/#microfrontends). |
| [Cargo Planner](https://simplyharbans.github.io/port-call/) | [Give machinery priority](https://simplyharbans.github.io/port-call/?goal=orders&priority=B2#priority-review). Five assignments change at identical totals. [Check the download in Python](port-call/README.md#check-a-downloaded-plan). |
| [Clearing Desk](https://simplyharbans.github.io/banking/) | The statement and ledger both total NOK 12,480. Find two offsetting NOK 300 errors, request corrections and review the replacement. [Check the exported decision in Python](banking/README.md#evidence-and-checks). |

The [invoice study](https://simplyharbans.github.io/engineering/#microfrontends) lets you change either price on a copy of the [recorded booking](pilot-report.json). Compare the [NOK 0.01 overcharge](https://simplyharbans.github.io/decision-study/?case=invoice) with [two records at the old price](https://simplyharbans.github.io/decision-study/?case=stale). The first fails reconciliation. The second passes it and still fails the independent price check. [Reproduce the three runs](decision-study/README.md).

## Key projects

- **[Wallenius Wilhelmsen](https://simplyharbans.github.io/work/wallenius-wilhelmsen/)** · I lead architecture and delivery for the Equipment Management System. I turned planning workbooks into a shared forecast contract, defined the delivery standard and led production release and recovery decisions.
- **[Widerøe / Norwegian](https://simplyharbans.github.io/work/wideroe-norwegian/)** · With Norwegian’s team, I migrated Widerøe users to Norwegian’s sign-in platform using SAP Customer Data Cloud. I led the modernisation of booking, profiles and payments across Java 8 to 21, Spring Boot 2 to 3 and AWS. I built reusable Jenkins pipelines and connected test runs to traces in Elastic.
- **[Storebrand / SPP](https://simplyharbans.github.io/work/storebrand-spp/)** · I designed an insurance data feed and led its migration from IBM Integration Bus and MQ to Azure Data Factory through production testing. I also built a Java relay from IBM MQ to Azure Service Bus, automated certificate management and wrote a Python tool to migrate Maven packages to GitHub Packages. [Try the independent migration exercise](https://simplyharbans.github.io/work/storebrand-spp/#migration-plan).
- **[JPMorgan Chase](https://simplyharbans.github.io/work/jpmorgan-chase/)** · I coordinated an infrastructure upgrade across six teams that cut deployment time from 45 to 10 minutes. I refactored reference data services to cut product onboarding from three months to two weeks. Parallel processing reduced a separate 10,000-record job from eight hours to two.

[Earlier client work](https://simplyharbans.github.io/work/products-and-earlier-work/) includes SAS Cargo, TUI UK and software for tracking and managing Cisco devices. [Freelance products](https://simplyharbans.github.io/work/freelance-products/) covers Characterdaily and Vowels.

[Explore the stack by project](https://simplyharbans.github.io/#stack) · [Reconcile synthetic user accounts](https://simplyharbans.github.io/work/wideroe-norwegian/#identity-check) · [Check all 512 three-user mapping combinations](identity.test.mjs)

## Music

[The Arc of Remembering](https://simplyharbans.github.io/#sound) is a piece in three movements for a steel instrument I built for the browser. On a touchscreen, try D3, A3 and F4 together in D Kurd. Each finger starts a separate voice, so a chord can ring over the music. Sound starts when you play.

## Software Delivery Intelligence

I separated project knowledge, execution and permissions. Parallel agents can pick up work from a checkpoint, check current source and independently challenge a fix. I retain production authority. [Follow the six stages](https://simplyharbans.github.io/ai-engineering/#lifecycle) from planning rules through implementation, review and runtime verification. Then [change the release conditions](https://simplyharbans.github.io/ai-engineering/#release-check) and inspect the [public exercise](ai-engineering/release.mjs). The enterprise implementation stays private.

### A runnable decision from discovery to rollout

[Replay a late inspection](https://simplyharbans.github.io/ai-engineering/#walkthrough) · [Decision code](ai-engineering/decision.mjs) · [Reproduction guide](ai-engineering/) · [Tests](decision.test.mjs)

The depot has two returned units and one active hold. An old clearance arrives last. Switch from arrival order to per-unit sequence numbers, then introduce one incorrect canary read. The forecast moves from two units to one. Even with the correct build running, the final decision changes when the business outcome is wrong.

In this synthetic example you can change which sources the agent trusts, what tools it can use, how events are ordered and what would block a release. Download a trace and run `node ai-engineering/replay.mjs forecast-trace.json` to check that every recorded result follows from its inputs.

## Engineering writing

[All field notes](https://simplyharbans.github.io/blog/) use independent examples. The portfolio exercises run locally in the browser.

- [Listen to a stale edit](https://simplyharbans.github.io/blog/first-note/), [test independent review](https://simplyharbans.github.io/blog/missing-wheel/), [trace a build](https://simplyharbans.github.io/blog/printed-ticket/) and [rehearse a rollback](https://simplyharbans.github.io/blog/partial-pickup/).
- [What can the assistant see?](https://simplyharbans.github.io/blog/invisible-booking/) and [what actually reaches the customer?](https://simplyharbans.github.io/blog/review-time/) examine how people work with AI.
- [Compare account identities](https://simplyharbans.github.io/blog/counts-match/) and [bring a bug back](https://simplyharbans.github.io/blog/one-good-run/) to see exactly which tests detect each mistake.
- [The unit came back. Can I promise it to a customer?](https://simplyharbans.github.io/blog/availability/) turns a planning question into an event contract and a rollout test.
- [A passing health check and 16 timeouts](https://simplyharbans.github.io/blog/ready-but-unavailable/) documents the recovery of local inference.
- [Model changes](https://simplyharbans.github.io/blog/model-change/), [retrieval authority](https://simplyharbans.github.io/blog/retrieval/) and [delivery continuity](https://simplyharbans.github.io/blog/delivery/) cover the rest of the handoff.

## Start with a failure

[Reproduce a passing case and an invoice hold](workspace/evidence/acceptance/) from a real browser run with synthetic data. No account, model download or browser installation is needed for this check.

| Question | Run it | Inspect the implementation |
| --- | --- | --- |
| Did the model decline or did it time out? | [Inspect 16 traces and find setup instructions](https://simplyharbans.github.io/studio-ai/) | [Failed run](studio-ai/timeout-run.json) · [Release run](studio-ai/live-evaluation.json) · [Spring AI orchestration](https://github.com/SimplyHarbans/studio-schedule-approvals/tree/main/intake) |
| Can a draft become a booking without staff review? | [Compare Studio drafts](https://simplyharbans.github.io/workspace/#/demo) | [Recorded model adapter](workspace/intake-replay.mjs) · [Authenticated Java service](https://github.com/SimplyHarbans/studio-schedule-approvals/tree/main/intake) |
| Can two matching amounts still be wrong? | [Complete a rehearsal](https://simplyharbans.github.io/workspace/#/demo) | [Playwright export](workspace/evidence/guided-browser.cjs) · [Independent Python checker](https://github.com/SimplyHarbans/timbre-acceptance/tree/3a0ddaf4552f820bcaa41f482f4176347c78068a/workspace-review) |
| Does filling the ship serve the most customers? | [Disrupt a voyage](https://simplyharbans.github.io/port-call/) | [Dynamic programming](port-call/dispatch.mjs) · [Exhaustive comparison](dispatch.test.mjs) |
| Can two errors cancel out in the total? | [Reconcile a batch in Clearing Desk](https://simplyharbans.github.io/banking/) | [Reconciliation rules](banking/engine.mjs) · [Python verifier](banking/verify.py) · [Verifier tests](banking/test_verify.py) |
| Can a correct answer expire? | [Change the permission](https://simplyharbans.github.io/lab/#cache) | [Evaluation logic](lab/model.mjs) · [Engineering blog](https://simplyharbans.github.io/blog/) |

[Component index](https://simplyharbans.github.io/#projects) · [Browser and contract checks](https://github.com/SimplyHarbans/simplyharbans.github.io/actions/workflows/portfolio.yml)

## Model evaluation and transaction ordering

[Explore the agent architecture](https://simplyharbans.github.io/ai-engineering/#architecture) to see how I preserve project decisions, scope tasks, restrict tool access and verify a change before human approval. In the [fictional scheduling case](https://simplyharbans.github.io/ai-engineering/#delivery-case), the band moves to 13:00 but the desk still expects it at 10:00. [Three Java tests](https://github.com/SimplyHarbans/studio-schedule-approvals/blob/main/intake/src/test/java/studio/timbre/ScheduleExportTest.java) use two H2 connections to check the original failure, the corrected statement order and rollback.

The [first model evaluation](https://simplyharbans.github.io/ai-engineering/#evaluation) compares two Qwen configurations on eleven English and Norwegian requests. Both missed the same clear Norwegian request. On an [expanded set of 16 cases](https://simplyharbans.github.io/studio-ai/) using the same eleven requests plus five more, revising the second review prompt raised correct drafts from four to six out of eight clear requests. Both working runs withheld all eight unsuitable requests. I used these examples to tune the prompt. They measure regressions on familiar inputs. I kept rules as the default and required staff review.

<a id="port-call"></a>

## Cargo Planner

[Machinery](https://simplyharbans.github.io/port-call/?goal=orders&priority=B2#priority-review) and [textiles](https://simplyharbans.github.io/port-call/?goal=orders&priority=F6#priority-review) produce the same proposed manifest. Which shipment did the planner promise? I added the requested priority to the [browser export](port-call/examples/NS-204-clear-orders-B2.json). An [independent Python check](port-call/README.md#check-a-downloaded-plan) can flag the wrong request even if every assignment matches. [Compare the five changes](port-call/examples/NS-204-clear-orders-B2-changes.csv) or [read the decision](https://simplyharbans.github.io/blog/cargo-priority/).

The batch planner compares first-fit with a bounded dynamic program. For six indivisible shipments with two eligible loading ports, the exhaustive test checks 729 possible assignments per scenario. The default choice trades four shipments carrying 48 containers for three carrying 50. Each waitlisted shipment has its own comparison against the best plan that includes it. Neither simulation reserves actual capacity.

The separate single-booking planner starts with 80 scheduled loads. Oslo is discharge-only. Try Gothenburg, review the proposed 12 containers, commit with the lost reply enabled, then retry twice. The single saved allocation brings the total to 92. Inspect the decision trace, reset and try missing or conflicting permissions. The single-voyage exercise uses synthetic data and IndexedDB on this device.

In the [AI lab](https://simplyharbans.github.io/lab/), change the scope check to see when a cached answer becomes unsafe. Compare a memo with a loading permit and reverse the order of two answers to test how a recorded model judged them. The [field guide](https://simplyharbans.github.io/field-guide/) offers practice questions across eight engineering areas.

## Timbre Studio

[Open the workspace](https://simplyharbans.github.io/workspace/) · [Product brief](https://simplyharbans.github.io/timbre/) · [Run the authenticated Spring edition](https://github.com/SimplyHarbans/studio-schedule-approvals/tree/main/intake)

The queue carries several rehearsals from a reviewed request through room offer, recorded musician approval, reservation, invoice reconciliation and sign-off. A changed offer needs fresh approval. Interrupted replies recover the original reservation. The accepted price remains the reference when both finance records agree on the wrong amount.

| Surface | Responsibility and state |
| --- | --- |
| Public workspace here | Explicit guest demonstration. Fictional cases persist in browser storage on this device. |
| Spring workspace | Separate staff interface with a session-authenticated API. Server-derived prices and identities, revision checks, audit events and a durable H2 database. Each staff identity has a separate synthetic studio. |
| Spring AI intake | Optional English/Norwegian interpretation with supporting source phrases and mandatory staff review. It cannot approve, price or reserve. |
| React and Angular | Independently built, read-only snapshots of compatible reservations and finance records. They do not mutate the Spring database. |

The [workspace README](workspace/README.md) explains the adapters and browser scope. The [API contract](https://github.com/SimplyHarbans/studio-schedule-approvals/blob/main/intake/WORKSPACE-API.md) and [server proof](https://github.com/SimplyHarbans/studio-schedule-approvals/tree/main/intake/checks) explain authentication, concurrent booking, stable operation recovery and process restart checks.

This is an independent product with fictional studio records. The coordinator records customer acceptance. The demo has no musician authentication, external calendar, payment provider or invoice delivery.

## Connected engineering studies

The [earlier engineering page](https://simplyharbans.github.io/engineering/) preserves the recorded shift, decision exercises, routing-cost comparison and playable handpan. The [single-case desk](https://simplyharbans.github.io/desk/) retains its AI comparison and staff-flow recording. Both run independently of the authenticated Spring workflow.

- [React and Angular](studio-workspace/README.md): separately built reservation and finance views with a shared snapshot contract.
- [AI evaluation](https://simplyharbans.github.io/ai-engineering/#evaluation): eleven authored English and Norwegian requests, including failed and withheld drafts. The original single-case study is retained under `desk/`.
- [Python pilot](https://github.com/SimplyHarbans/timbre-studio): a separate SQLite-backed booking, receipt and invoice service with recovery after a process exit.
- [Independent acceptance](https://github.com/SimplyHarbans/timbre-acceptance): compare a recorded business outcome with approved terms.
- [Release decision study](https://simplyharbans.github.io/decision-study/): show how two records can agree on a wrong price.
- [Routing comparison](https://simplyharbans.github.io/engineering/#routing-cost): explore the cost of a missed escalation using the recorded 24-message challenge.
- [Kotlin reviewer](https://github.com/SimplyHarbans/submission-outcomes/tree/main/kotlin-review): distinguish confirmation events from unique reservations.

[Browse implementations by technology](https://simplyharbans.github.io/#projects). To try the NOK 0.01 invoice discrepancy offline, extract [Timbre.zip](https://simplyharbans.github.io/Timbre.zip?v=fc5d41e16b) and open `Invoice-review.html`. The download includes the Python pilot, independent checks for the desk and workspace, and selected source files from eight projects. `SOURCES.json` identifies the exact revisions. The [authenticated Spring service](https://github.com/SimplyHarbans/studio-schedule-approvals/tree/main/intake) is distributed separately.

## Build and check

The portfolio and guest workspace use static HTML, CSS and JavaScript. Serve the repository with `python3 -m http.server 8000 --bind 127.0.0.1` and open [the local portfolio](http://127.0.0.1:8000/). To regenerate and test the site, use Python 3.11+ and Node.js 24 from the repository root.

```sh
python3 scripts/build-profile.py
npm test
```

The profile build refreshes the shared navigation, including the headers in `ai-engineering/index.html` and `port-call/index.html`. It also inserts the instrument from `templates/arc.html` into `templates/home.html`. The browser suite checks every published page at phone, tablet and desktop widths and follows the main workflows at 320, 390 and 1440 pixels. For screenshots, exported receipts and failure traces, see the [local command and evidence](workspace/README.md#automated-browser-acceptance).

To check the handpan, run `npm ci`, `npx playwright install chromium webkit` and `HANDPAN_WEBKIT=1 node --test workspace/evidence/handpan-browser.cjs`. Chromium sends simultaneous contacts to the pads. Both engines check repeated strikes, keyboard controls, audio startup and recovery. The [Safari test](workspace/evidence/handpan-safari.cjs) uses Apple's WebDriver on a Mac to check the audio clock and transport controls.

`content/career.json` supplies the detailed engagements. `templates/home.html` and `templates/timbre.html` define the main visitor journey. `content/cv.md` supplies the web CV. The published [two-page CV](Harbans-Grewal-CV.pdf) preserves the supplied layout and adds links to GitHub, the portfolio and the relevant case studies. Its SHA-256 is checked by the portfolio tests. Run `python3 scripts/build-cv.py` with ReportLab and the Inter fonts to rebuild the print draft under `build/`. The print copy has its own two-page layout. [Page one](cv/evidence/page-1.webp) and [page two](cv/evidence/page-2.webp) preview the PDF. Refresh both after a print change with the following commands from the repository root using Poppler and ImageMagick.

```sh
mkdir -p build
pdftoppm -scale-to 1420 -png Harbans-Grewal-CV.pdf build/cv
for page in 1 2; do
  convert "build/cv-$page.png" -quality 92 "cv/evidence/page-$page.webp"
done
```

The [brand asset record](assets/branding/README.md) documents the current mark, printed and web variants, and the original JPEG. The AI case page replays recorded observations from `desk/inference.mjs` without making model calls.

The legacy invoice checker is generated from [reconcile.ts](https://github.com/SimplyHarbans/timbre-invoice-review/blob/bbfaf6371ae6f5a90f348952c841be46e2863776/reconcile.ts). With Node.js 24, run `node sync-check.mjs ../timbre-invoice-review/reconcile.ts --check` to compare it. Report tests use the recorded pilot export.

The [playable instrument](https://simplyharbans.github.io/#sound) pairs browser-rendered steel with three original eight-bar Web Audio studies. A low D Kurd call returns with a different answer. B Celtic minor holds a repeating root, fifth and octave beneath the melody. Moon D major opens from A and returns to D. Each movement leaves time for the resonance to fade. The latter two note sets follow the published [B Celtic minor](https://ravvast.com/products/rav-vast-b-celtic-minor) and [Moon D major](https://ravvast.com/products/rav-moon-d-major) tunings. The shared nine-pad interface is an interpretation, with synthesised sounds and no recorded samples. Playback starts only on request and stops when the page is hidden. Choose one movement, play all three or touch the nine fields. The original CV portrait introduces the author. The mandala remains the site mark.
