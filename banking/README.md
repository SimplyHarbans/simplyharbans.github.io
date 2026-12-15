# Clearing Desk

A one-minute bank operations exercise. Two files agree on **NOK 12,480**. Would you close the batch?

## Reproduce the decision

From the repository root, run `python3 -m http.server 3000 --bind 127.0.0.1` and open [Clearing Desk](http://127.0.0.1:3000/banking/). The browser loads static files and local portfolio assets. There is no install step.

1. Leave **Offsetting errors** selected. The statement exceeds the ledger by NOK 300 on RF-1041. On RF-1042 the ledger exceeds the statement by NOK 300. **HOLD** blocks close even though the net difference is zero. Download the original with **Export JSON**.
2. Select either reference to inspect the actual source IDs. Choose **Request correction** once per exception. Requests leave the records and decision unchanged.
3. Choose **Receive new snapshot**. The simulated source returns a complete replacement file. The audit trail retains the original download. The new decision is **READY** and the review count starts at zero.
4. Inspect each pair and choose **Confirm match** four times. **Close batch** now signs off the simulation. Export again. Restart or change scenarios to begin a fresh run.

Use Tab and Enter to activate a reference or action. On narrow screens **Review ↓** jumps to the selected detail. The arrows there cycle through all references.

## Why compare by reference?

The comparison uses statement minus ledger. The total is useful context, but the decision depends on every reference. The table keeps both amounts together, and the detail shows the underlying events. The amount, exception label and icon convey the result without relying on color.

| Scenario | First decision | Reason |
| --- | --- | --- |
| Offsetting errors | HOLD | Two amount differences cancel. |
| Retry · same event | READY | L-1041 arrives twice. One ID with identical content counts once. |
| Duplicate posting | HOLD | Two distinct ledger IDs point to RF-1041. Both count. |
| Missing & unexpected | HOLD | RF-1042 has no ledger row. RF-1045 has no statement row. |
| Currency mismatch | HOLD | Matching digits in NOK and EUR do not settle the same obligation. |
| Clean batch | READY | Four one-to-one matches still need human review. |

## Evidence and checks

From the repository root, run the [reconciliation tests](../banking.test.mjs) and [verifier tests](test_verify.py). The Node suite sends each scenario’s original receipt and any replacement through the [Python verifier](verify.py). It then changes one ledger entry in each READY receipt and checks that verification fails.

```sh
node --test banking.test.mjs
python3 -B -m unittest discover -s banking
```

To check your own download, replace `path.json` with the path to the exported file.

```sh
python3 banking/verify.py path.json
```

The verifier groups the raw deliveries by ID and reference and recomputes each finding independently. A correctly reported hold prints `OK: HOLD`. Changing only that decision to READY makes verification fail. The corrected snapshot prints `OK: READY` even before you review it. Only the operator can close the batch.

- [The reconciliation engine](engine.mjs) keeps immutable source snapshots. `reconcile(statement, ledger)` returns exactly `schema`, `statement`, `ledger`, `decision` and `findings` for `clearing-desk/v1`. Raw deliveries, including retries, stay in the export. Both `totals(rows)` and `difference(receipt)` count identical deliveries once per source.
- Each source has its own ID namespace. Rows contain exactly `id`, `ref`, `currency` and `minor`. Tokens use `[A-Z0-9-]{1,32}`. Amounts are positive integer minor units up to 1,000,000,000 in NOK, EUR or USD. Each side accepts up to 200 deliveries. The statement requires at least one. A conflicting ID stops reconciliation.
- Each reference in the union receives the first applicable result in order, from DUPLICATE through UNEXPECTED, MISSING, CURRENCY, AMOUNT and finally MATCH. Findings sort by ASCII reference. Only all MATCH yields READY.
- [The browser](desk.mjs) renders that result and records human actions. Reviews belong to one run and snapshot. Even an unchanged reference needs review after a new receipt. Downloading a receipt from **Audit trail** never restores old permissions.

## Limits

All records and corrections are fictional. No money moves, no clients participate and no external service receives data. The scripted correction treats the statement as authoritative. There are no fees, partial settlements, conversion rates, live feeds, authentication or second operator. The audit trail lives in memory and resets on reload. The JSON verifies the consistency of one snapshot. It cannot prove origin, prior history or human sign-off.
