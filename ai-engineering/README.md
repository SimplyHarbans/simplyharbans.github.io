# Software Delivery Intelligence

[Field results](https://simplyharbans.github.io/ai-engineering/#fieldwork) · [Architecture](https://simplyharbans.github.io/ai-engineering/#architecture) · [Delivery cycle](https://simplyharbans.github.io/ai-engineering/#lifecycle)

I architected and built this system for my own delivery work. Its agents found and resolved multiple integration failures while every service health check was green. They reconcile source, API behaviour, database records and browser results with the accepted business rule. I own the decision to release and how we recover.

These public examples reproduce individual engineering decisions with fictional data. The enterprise implementation stays private.

## A running build can still make the wrong promise

I held a change to my delivery system after [4,857 checks passed](https://simplyharbans.github.io/ai-engineering/#independent-review). I adapted the two failure patterns into this independent forecast example. The planner can offer A. B is on hold. An answer counts only if it comes from the current page and build within two seconds.

| Try a response | What a reviewer learns |
| --- | --- |
| [Right build, wrong unit](https://simplyharbans.github.io/ai-engineering/?gate=wrong#release-check) | A total of one looks right. The system returned B. Pause the rollout. |
| [Earlier browser page](https://simplyharbans.github.io/ai-engineering/?gate=stale#release-check) | The response names A, but it belongs to an earlier page. The current outcome is unknown. |
| [Late retry](https://simplyharbans.github.io/ai-engineering/?gate=late#release-check) | A arrives at 2,350 ms. The deadline has passed. Request fresh evidence. |
| [Missing response](https://simplyharbans.github.io/ai-engineering/?gate=missing#release-check) | The version matches. No response establishes what a planner saw. |
| [Complete result](https://simplyharbans.github.io/ai-engineering/?gate=ready#release-check) | The approved build returns only A on the current page within the deadline. |

[Decision code](release.mjs) · [Boundary tests](../sdi.test.mjs) · [Compare twenty sample reads](https://simplyharbans.github.io/ai-engineering/?logic=version&release=drift#walkthrough)

## Why did the proposed fix pass the first test?

[Try the review](https://simplyharbans.github.io/ai-engineering/#route-review) · [Storage keys](routes.mjs) · [Independent SQLite comparison](../routes.test.mjs)

Two routes share Pier 7. A record per stop and operator preserves both routes when the operators differ. The independent reviewer tests one operator running both routes and the second update replaces the first. A record per stop and route survives the same test.

Run `node --test routes.test.mjs` at the repository root on Node 24. The suite compares three keys, two arrival orders and six scenarios with an independent in-memory database implementation. All 36 comparisons check complete expected associations, including the operator. Four further comparisons run a delayed update after both routes are stored. [Roll back](https://simplyharbans.github.io/ai-engineering/?key=route&first=west&writer=rollback#route-recovery) and the old writer loses West. [Fix forward](https://simplyharbans.github.io/ai-engineering/?key=route&first=west&writer=forward#route-recovery) and both survive. The exercise assumes one current assignment per route at a given stop and ordered updates within each route. It does not model concurrent transactions or older messages arriving late.

## Investigating integration failures and testing releases


[Investigate the studio calendar](https://simplyharbans.github.io/ai-engineering/#integration) · [Matching and replay](integration.mjs) · [Integration tests](../integration.test.mjs)

Six receipts can cover just five of six bookings. The exercise reconciles each booking with both its delivery acknowledgements and the calendar itself. An operator can replay a missing booking after the waiting period. A room conflict requires a person to resolve it. The controls run deterministic examples with fictional records. They make no live model calls.

## Did recovering a booking fix the report?

[Compare the room totals](https://simplyharbans.github.io/ai-engineering/#room-hours) · [Read the SQL](report.sql) · [Run the SQLite comparison](../report-hours.test.mjs)

The six rehearsals each last one hour. The faulty report counts acknowledgements. The replacement counts one hour per booking only after checking the room and version against a complete snapshot.

| Situation | Receipt hours | Calendar hours | Decision |
| --- | ---: | ---: | --- |
| S5 counted twice, S6 missing | 6 | 5 | Check the missing booking and its age. |
| [After two deliveries of S6](https://simplyharbans.github.io/ai-engineering/?delivery=missing&replays=2#room-hours) | 8 | 6 | Publish six verified hours. |
| [S5 and S6 swap rooms](https://simplyharbans.github.io/ai-engineering/?delivery=swapped#room-hours) | 6 | 6 | Hold despite matching totals in both rooms. |
| [Incomplete extract](https://simplyharbans.github.io/ai-engineering/?delivery=partial#integration) | 5 | 5 | Refresh the extract before any retry. |

The URL reconstructs a fictional snapshot. The browser runs JavaScript. The Node tests load the same inputs into in-memory SQLite, execute a separate query and compare both implementations against fixed expectations. The test covers one studio, one day, one-hour slots and a unique source ID per booking. The matcher requires `complete: true` before approving a retry or publishing a report. In a live service I would verify that flag against source checkpoints and store the operation ID in the same transaction as the calendar change.

## Can a planner promise the second unit?

[Run the synthetic case](https://simplyharbans.github.io/ai-engineering/#walkthrough) · [Read the decision record](https://simplyharbans.github.io/blog/availability/) · [Enterprise context](https://simplyharbans.github.io/work/wallenius-wilhelmsen/)

A clearance for B arrives after a newer maintenance hold. The naive projection promises two units. Only A is eligible. Switch to per-unit versions, then try one incorrect read in the canary. The corrected build still has to earn the next rollout step.

## Reproduce the result

From the root of this repository, with Node 24, run the tests. In the browser select **Download trace** and pass the saved JSON file to the replay command.

```sh
node --test integration.test.mjs report-hours.test.mjs decision.test.mjs sdi.test.mjs
node ai-engineering/replay.mjs ~/Downloads/forecast-trace.json
```

In forecast.v2, the regression field reflects the five executed tests. The supplied approval is an input. The separate approvalCheck records whether that gate actually ran. The CLI also accepts the original forecast.v1 export.

The CLI rebuilds the evidence from the five scenario settings. A replay that matches exits 0 even for a decision to hold. An edited verdict, missing field or unsupported scenario exits 1. This is a consistency check. Anyone can regenerate a complete trace. A protected release would also need trusted identity, signed provenance and a durable approval log.

| Boundary | Implementation | Failure to try |
| --- | --- | --- |
| Retrieval | [Scope and policy revision](decision.mjs) | A newer draft or a match for a different tenant cannot authorize a change. |
| Tool execution | [Scoped builder and reviewer](decision.mjs) | The builder attempts a production write or reviews its own patch. |
| Event projection | [Five-event window](decision.mjs) | Clearance arrives after a hold. A gap returns unknown and blocks promotion. |
| Candidate | [Release policy](release.mjs) | A late patch invalidates review or the running build differs. |
| Operations | [Scenario tests](../decision.test.mjs) | One incorrect promise or a slow tail pauses expansion. |

The [test suite](../decision.test.mjs) covers 120 event orders, five duplicate variants per order and 756 combinations of the controls. The counts describe finite test coverage. The sample has no live integration with client infrastructure, model endpoints or deployment systems. For actual Spring AI inference, inspect the [authenticated service](https://github.com/SimplyHarbans/studio-schedule-approvals/tree/main/intake) and [recorded traces](https://simplyharbans.github.io/studio-ai/).
