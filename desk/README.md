# Timbre · Rehearsal desk

[Try the desk](https://simplyharbans.github.io/desk/) · [Watch the signed-in Spring AI workflow](https://simplyharbans.github.io/desk/staff/) · [Read the field brief](https://simplyharbans.github.io/desk/#field) · [Inspect 11 paired requests](https://simplyharbans.github.io/desk/#ai)

## What should the coordinator trust?

The musician approves Birch at NOK 330. Another band takes it, so the coordinator offers Cedar at NOK 540. If the billing register and invoice still say NOK 330, a two-way comparison passes. The last accepted quote is the independent source of the price. The desk holds the invoice until all three amounts agree.

1. Start a guest trial. The first message is for four people. Try the incomplete request to see why an access requirement needs clarification.
2. Confirm the English request, accept Birch, then choose **Another band takes Birch**. Declining the new offer ends the case without an invoice. Accepting it records a new agreement.
3. **Book and lose the reply**, reload, recover, then retry. The booking ID stays the same. The original reservation is reused.
4. **Both use the other price** puts a wrong price in two places. Compare the read-only snapshot in the [React and Angular panels](../studio-workspace/), then return to the desk. Correct the amount and close the case.
5. Export JSON and [verify it with independent Python rules](https://github.com/SimplyHarbans/timbre-acceptance/tree/master/case-review). Inspect the trial log. It keeps up to 20 isolated rehearsals, each with a fresh calendar.

## Deployment boundaries

- GitHub Pages runs a guest experience. The browser stores a synthetic case in the current tab. Closing the tab can remove it. **Exit** leaves a guest history in the tab for resumption. Clear history from the trial log to erase its contents.
- [Spring Boot 4.2, Spring Security and Spring AI 2.1](https://github.com/SimplyHarbans/studio-schedule-approvals/tree/main/intake) provide the authenticated local staff application, including a copy of this desk. Staff can transfer a reviewed intake directly within the same tab or export a five-field file. The browser never receives a model credential.
- The separately hosted edition uses a platform-provided account ID and the [D1 adapter](service.mjs). A conditional database write binds decisions and history to the same revision. Stale updates are refused. Guests never write to D1. This adapter expects trusted identity from its hosting platform. Never wire it directly to client-supplied identity headers.
- The calendar, competing band, customer response and invoice feed are simulated. The [Python service](https://github.com/SimplyHarbans/timbre-studio) exercises an actual process exit with local SQLite. No external calendar, customer notification or payment occurs.

## Run locally

Serve the repository root with Python 3.11+ and open [the guest desk](http://127.0.0.1:8000/desk/). The static edition does not run an account service. The server tests use Node 24 and an in-memory SQLite database. The model comparison replays the [recorded service outputs](https://github.com/SimplyHarbans/studio-schedule-approvals/tree/main/intake/checks/eval).

```sh
node --test desk/domain.test.mjs desk/test/service.test.mjs studio-workspace/source/shared/*.test.mjs
python3 -m http.server 8000 --bind 127.0.0.1
```

The rules are tuned against these authored examples. For a real deployment, compare manual entry, rules and assisted intake on fresh requests with consent. Record incorrect approvals, handling time, repeat contacts and invoice discrepancies. Start in shadow mode. A duplicate booking, an unapproved price or disclosure to the wrong user stops the pilot.
