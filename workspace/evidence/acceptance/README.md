# Would you release an invoice if every price agreed?

The studio charges NOK 270 per hour for Cedar. A two-hour booking costs NOK 540. If the same wrong price reaches the offer, booking and invoice, comparing those records alone can miss the error. A [separate Python reviewer](https://github.com/SimplyHarbans/timbre-acceptance/blob/3a0ddaf4552f820bcaa41f482f4176347c78068a/workspace-review/check_workspace.py) calculates the price from its own tariff and checks the history of the booking.

## What the reviewer should decide

The [verification script](../../../scripts/verify_exports.py) reads the original, then tests three temporary copies. It checks the input digest, verdict and exit code for each run. Each changed case must also fail for the expected reason.

| Case | Expected result | What the reviewer checks |
| --- | --- | --- |
| Original Cedar export | PASS · 0 | The reviewer calculates NOK 540 and confirms a complete booking history. |
| All three billing amounts say NOK 330 | HOLD · 1 | The billing copy of the approved price conflicts with the saved NOK 540 booking. |
| The quote, booking, billing and exported room rate all agree on NOK 330 for two hours | HOLD · 1 | The reviewer rejects the quote itself. Its own rate is NOK 270 per hour, even though the export says NOK 165. |
| The prices are correct and the status still says closed, but the final sign-off event is missing | INCOMPLETE · 2 | The history cannot establish that the coordinator closed the case. |

## Recorded evidence

This [synthetic export](cedar.json) was downloaded by the 390 px browser journey in [Actions run 49384229783](https://github.com/SimplyHarbans/simplyharbans.github.io/actions/runs/49384229783). The case contains no real customer data. It exercises the manual request path, interrupted confirmation, retry, invoice hold, correction and closure.

| Evidence | Value |
| --- | --- |
| Portfolio revision | `fc33a470dd7647d12987fe7577cc23c01f88f44b` |
| Reviewer revision | [3a0ddaf4](https://github.com/SimplyHarbans/timbre-acceptance/tree/3a0ddaf4552f820bcaa41f482f4176347c78068a/workspace-review) |
| Original SHA-256 | `dc1d137a142f4725cd87a57b5a24437f06d080c8338a2c656ffdd3d72c6408ae` |

## Reproduce the four checks

From the website repository root, use a fresh directory for the checker. Python 3.11 or later is sufficient.

```sh
review=$(mktemp -d)
git clone --quiet https://github.com/SimplyHarbans/timbre-acceptance.git "$review"
git -C "$review" checkout --quiet --detach 3a0ddaf4552f820bcaa41f482f4176347c78068a
python3 scripts/verify_exports.py "$review/workspace-review/check_workspace.py" --example
```

The script prints the reviewer’s verdict and reason for each case. It exits successfully only when all four outcomes match. The [CI workflow](../../../.github/workflows/portfolio.yml) repeats these controls on fresh exports from [browser checks](../guided-browser.cjs) at 320, 390 and 1440 pixels.

The review covers an unsigned fictional case. The operator’s identity and collection of money remain outside its scope. [Make a new booking](https://simplyharbans.github.io/workspace/#/demo).
