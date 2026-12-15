# Harbans Singh Grewal

Technical Lead & Solutions Architect · Oslo, Norway · AI systems and enterprise delivery

Available for short client visits and business trips. No relocation.

[Portfolio](https://simplyharbans.github.io/) · [One-minute overview](https://simplyharbans.github.io/#overview) · [Full CV](https://simplyharbans.github.io/cv/) · [Two-page PDF](https://simplyharbans.github.io/Harbans-Grewal-CV.pdf?v=20261215-1b0643ac) · [Engineering stack](https://simplyharbans.github.io/#stack) · [AI engineering](https://simplyharbans.github.io/ai-engineering/) · [AI experiments](https://simplyharbans.github.io/lab/) · [Field guide](https://simplyharbans.github.io/field-guide/)

## Three live demos

Each [demo](https://simplyharbans.github.io/#demos) runs in your browser with fictional records.

| Try it | Your decision |
| --- | --- |
| [Timbre Studio](https://simplyharbans.github.io/workspace/#/demo) | The register and invoice both say 330 kr. Should you sign off when the musician agreed to 540 kr? |
| [Port Call](https://simplyharbans.github.io/port-call/) | Six shipments compete for space. Choose between filling the ship and serving more customers, then withdraw a permit. |
| [Clearing Desk](https://simplyharbans.github.io/banking/) | The statement and ledger both total NOK 12,480. Find two opposite NOK 300 errors, hold the batch and try the corrected version. Download the decision and [check it independently in Python](https://github.com/SimplyHarbans/simplyharbans.github.io/tree/main/banking). |

## Music

[The Arc of Remembering](https://simplyharbans.github.io/#sound) is a piece in three movements for a steel instrument I built for the browser. Choose a movement, listen to the full arc or play along. The link takes you to the instrument. Sound starts when you play.

## Software Delivery Intelligence

I architected and built Software Delivery Intelligence. It coordinates AI agents that turn customer requirements into code, test the result and check which version is running. [Follow the six stages](https://simplyharbans.github.io/ai-engineering/#lifecycle) from planning rules through implementation, review and runtime verification. Then [change the release conditions](https://simplyharbans.github.io/ai-engineering/#release-check) and inspect the [public exercise](ai-engineering/release.mjs). The enterprise implementation stays private.

### A runnable decision from discovery to rollout

[Replay a late inspection](https://simplyharbans.github.io/ai-engineering/#walkthrough) · [Decision code](ai-engineering/decision.mjs) · [Reproduction guide](ai-engineering/) · [Tests](decision.test.mjs)

The depot has two returned units and one active hold. An old clearance arrives last. Switch from arrival order to per-unit sequence numbers, then introduce one incorrect canary read. The forecast moves from two units to one. Even with the correct build running, the final decision changes when the business outcome is wrong.

I built this synthetic example to make the design choices inspectable. A reviewer can change retrieval authority, tool permissions, event order, the projection and release conditions. Download a trace and run `node ai-engineering/replay.mjs forecast-trace.json` to check that every recorded result follows from its inputs.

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
| Did the model decline or did it time out? | [Inspect 16 traces and launch the private service](https://simplyharbans.github.io/studio-ai/) | [Failed run](studio-ai/timeout-run.json) · [Release run](studio-ai/live-evaluation.json) · [Spring AI orchestration](https://github.com/SimplyHarbans/studio-schedule-approvals/tree/main/intake) |
| Can a draft become a booking without staff review? | [Compare Studio drafts](https://simplyharbans.github.io/workspace/#/demo) | [Recorded model adapter](workspace/intake-replay.mjs) · [Authenticated Java service](https://github.com/SimplyHarbans/studio-schedule-approvals/tree/main/intake) |
| Can two matching amounts still be wrong? | [Complete a rehearsal](https://simplyharbans.github.io/workspace/#/demo) | [Playwright export](workspace/evidence/guided-browser.cjs) · [Independent Python checker](https://github.com/SimplyHarbans/timbre-acceptance/tree/3a0ddaf4552f820bcaa41f482f4176347c78068a/workspace-review) |
| Does filling the ship serve the most customers? | [Disrupt a voyage](https://simplyharbans.github.io/port-call/) | [Dynamic programming](port-call/dispatch.mjs) · [Exhaustive oracle](dispatch.test.mjs) |
| Can a correct answer expire? | [Change the permission](https://simplyharbans.github.io/lab/#cache) | [Evaluation logic](lab/model.mjs) · [Engineering blog](https://simplyharbans.github.io/blog/) |

[Component index](https://simplyharbans.github.io/#projects) · [Browser and contract checks](https://github.com/SimplyHarbans/simplyharbans.github.io/actions/workflows/portfolio.yml)

## AI engineering

The [AI case study](https://simplyharbans.github.io/ai-engineering/) makes the design decisions inspectable: durable project knowledge, scoped agent tasks, governed tools, staged patch verification and human release authority. It connects the architecture to a reported enterprise defect investigation, keeping the client's implementation private and the broader product acceptance boundary explicit.

The same page presents actual recorded Spring AI / Ollama outputs for eleven authored English and Norwegian requests. Visitors can inspect both tested model configurations, supporting source phrases, withheld requests and the Norwegian case both missed. The stated rollout decision is to retain rules as the default and staff review; these are small regression results, not production accuracy.

## Port call

The batch planner compares first-fit with a bounded dynamic program. For six indivisible shipments with two eligible loading ports, the exhaustive test checks 729 possible assignments per scenario. The default choice trades four shipments carrying 48 containers for three carrying 50. Neither simulation reserves actual capacity.

The separate single-booking planner starts with 80 scheduled loads. Oslo is discharge-only. Try Gothenburg, review the proposed 12 containers, commit with the lost reply enabled, then retry twice. The single saved allocation brings the total to 92. Inspect the decision trace, reset and try missing or conflicting permissions. The single-voyage exercise uses synthetic data and IndexedDB on this device.

The experiments compare scoped cache reuse, retrieval authority and order-reversed model judgments. The cache and search use small transparent local algorithms. The judge uses one recorded batch and two deterministic controls. The field guide separates demonstrations from study questions across eight engineering areas.

## Key projects

- **[Wallenius Wilhelmsen](https://simplyharbans.github.io/work/wallenius-wilhelmsen/)** · I lead architecture, product delivery and production recovery for the Equipment Management System. I built Software Delivery Intelligence to connect planning decisions, implementation, review and runtime verification.
- **[Widerøe / Norwegian](https://simplyharbans.github.io/work/wideroe-norwegian/)** · I migrated Widerøe users to Norwegian with the Norwegian team using SAP Customer Data Cloud. I led the modernisation of booking, profiles and payments across Java 8 to 21, Spring Boot 2 to 3 and AWS. I built reusable Jenkins pipelines and connected test runs to traces in Elastic.
- **[Storebrand / SPP](https://simplyharbans.github.io/work/storebrand-spp/)** · I led the migration from IBM Integration Bus and MQ to Azure Data Factory through production testing. I built the Java relay to Azure Service Bus, automated certificate management with Key Vault and wrote Python tooling to migrate Maven packages to GitHub Packages. [Try the independent migration exercise](https://simplyharbans.github.io/work/storebrand-spp/#migration-plan).
- **[JPMorgan Chase](https://simplyharbans.github.io/work/jpmorgan-chase/)** · I coordinated an infrastructure upgrade across six teams that cut deployment time from 45 to 10 minutes. I refactored reference data services to reduce product onboarding from three months to two weeks.

[Earlier client work](https://simplyharbans.github.io/work/products-and-earlier-work/) includes SAS Cargo, TUI UK and software for tracking and managing Cisco devices. [Freelance products](https://simplyharbans.github.io/work/freelance-products/) covers Characterdaily and Vowels.

[Explore the stack by project](https://simplyharbans.github.io/#stack) · [Reconcile synthetic user accounts](https://simplyharbans.github.io/work/wideroe-norwegian/#identity-check) · [Check all 512 three-user mapping combinations](identity.test.mjs)

## Timbre: a studio coordinator's workflow

[Open the workspace](https://simplyharbans.github.io/workspace/) · [Product brief](https://simplyharbans.github.io/timbre/) · [Run the authenticated Spring edition](https://github.com/SimplyHarbans/studio-schedule-approvals/tree/main/intake)

The queue carries several rehearsals from a reviewed request through room offer, recorded musician approval, reservation, invoice reconciliation and sign-off. A changed offer needs fresh approval. Interrupted replies recover the original reservation. The accepted price remains the reference when both finance records agree on the wrong amount.

| Surface | Responsibility and state |
| --- | --- |
| Public workspace here | Explicit guest demonstration. Fictional cases persist in browser storage on this device. |
| Spring workspace | Separate staff interface with a session-authenticated API. Server-derived prices and identities, revision checks, audit events and a durable H2 database. Each staff identity has a separate synthetic studio. |
| Spring AI intake | Optional English/Norwegian interpretation with supporting source phrases and mandatory staff review. It cannot approve, price or reserve. |
| React and Angular | Independently built, read-only snapshots of compatible reservations and finance records. They do not mutate the Spring database. |

The [workspace README](workspace/README.md) explains the adapters and browser scope. The [API contract](https://github.com/SimplyHarbans/studio-schedule-approvals/blob/main/intake/WORKSPACE-API.md) and [server proof](https://github.com/SimplyHarbans/studio-schedule-approvals/tree/main/intake/checks) explain authentication, concurrent booking, stable operation recovery and process restart checks.

This is an independent product with fictional studio records. Customer acceptance is recorded by the coordinator; no musician authentication, external calendar, payment provider or invoice delivery is connected.

## Connected engineering studies

The [earlier engineering page](https://simplyharbans.github.io/engineering/) preserves the recorded shift, decision exercises, routing-cost comparison and playable handpan. The [single-case desk](https://simplyharbans.github.io/desk/) retains its AI comparison and staff-flow recording. These are separate from the new authoritative Spring workflow.

- [React and Angular](studio-workspace/README.md): separately built reservation and finance views with a shared snapshot contract.
- [AI evaluation](https://simplyharbans.github.io/ai-engineering/#evaluation): eleven authored English and Norwegian requests, including failed and withheld drafts. The original single-case study is retained under `desk/`.
- [Python pilot](https://github.com/SimplyHarbans/timbre-studio): a separate SQLite-backed booking, receipt and invoice service with recovery after a process exit.
- [Independent acceptance](https://github.com/SimplyHarbans/timbre-acceptance): compare a recorded business outcome with approved terms.
- [Release decision study](https://simplyharbans.github.io/decision-study/): show how two records can agree on a wrong price.
- [Routing comparison](https://simplyharbans.github.io/engineering/#routing-cost): explore the cost of a missed escalation using the recorded 24-message challenge.
- [Kotlin reviewer](https://github.com/SimplyHarbans/submission-outcomes/tree/main/kotlin-review): distinguish confirmation events from unique reservations.

[Browse implementations by technology](https://simplyharbans.github.io/#projects). [Timbre.zip](https://simplyharbans.github.io/Timbre.zip) retains the earlier Python pilot and selected companion sources identified in SOURCES.json. It is not a distribution of the new Spring workflow.

## Build and check

The main site and new workspace are static HTML, CSS and JavaScript. Serve this repository with `python3 -m http.server 8000 --bind 127.0.0.1`. No frontend package installation is needed.

```sh
python3 scripts/build-profile.py
node --test *.test.mjs workspace/*.test.mjs studio-workspace/source/shared/*.test.mjs
```

The profile build inserts `templates/arc.html` into `templates/home.html` before adding the playable instrument. Clearing Desk lives separately in `banking/`. For the guided Timbre browser check, see the [local command and evidence](workspace/README.md#automated-browser-acceptance).

`content/career.json` supplies the detailed engagements. `templates/home.html` and `templates/timbre.html` define the main visitor journey. `content/cv.md` supplies the web CV. The published [two-page CV](Harbans-Grewal-CV.pdf) preserves the supplied layout and adds links to GitHub, the portfolio and the relevant case studies. Its SHA-256 is checked by the portfolio tests. The optional ReportLab script writes a separate local draft under `build/`. The [brand asset record](assets/branding/README.md) documents the current mark, printed and web variants, and the original JPEG. The AI case page reuses the checked-in `desk/inference.mjs` observations; its controls explain and replay evidence without making model calls.

The legacy invoice checker is generated from [reconcile.ts](https://github.com/SimplyHarbans/timbre-invoice-review/blob/bbfaf6371ae6f5a90f348952c841be46e2863776/reconcile.ts). With Node24, run `node sync-check.mjs ../timbre-invoice-review/reconcile.ts --check` to compare it. Report tests use the recorded pilot export.

The [playable instrument](https://simplyharbans.github.io/#sound) pairs browser-rendered steel with three original eight-bar Web Audio studies. A low D Kurd call returns with a different answer. B Celtic minor holds a repeating root, fifth and octave beneath the melody. Moon D major opens from A and returns to D. Each movement leaves time for the resonance to fade. The latter two note sets follow the published [B Celtic minor](https://ravvast.com/products/rav-vast-b-celtic-minor) and [Moon D major](https://ravvast.com/products/rav-moon-d-major) tunings. The shared nine-pad interface is an interpretation, with synthesised sounds and no recorded samples. Playback starts only on request and stops when the page is hidden. Choose one movement, play all three or touch the nine fields. The original CV portrait introduces the author. The mandala remains the site mark. K.O.S. and Satsanga are separate private projects.
