# Investigating integration failures and testing releases

[Investigate the studio calendar](https://simplyharbans.github.io/ai-engineering/#integration) · [Matching and replay](integration.mjs) · [Integration tests](../integration.test.mjs)

Six receipts from six bookings can still mean a missing room. The exercise reconciles each booking with both its delivery acknowledgements and the calendar itself. An operator can replay a missing booking after the waiting period. A room conflict requires a person to resolve it. The controls run deterministic examples with fictional records. They make no live model calls.

## Can a planner promise the second unit?

[Run the synthetic case](https://simplyharbans.github.io/ai-engineering/#walkthrough) · [Read the decision record](https://simplyharbans.github.io/blog/availability/) · [Enterprise context](https://simplyharbans.github.io/work/wallenius-wilhelmsen/)

A clearance for B arrives after a newer maintenance hold. The naive projection promises two units. Only A is eligible. Switch to per-unit versions, then try one incorrect read in the canary. The corrected build still has to earn the next rollout step.

## Reproduce the result

From the root of this repository, with Node 24, run the tests. In the browser select **Download trace** and pass the saved JSON file to the replay command.

```sh
node --test integration.test.mjs decision.test.mjs sdi.test.mjs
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
