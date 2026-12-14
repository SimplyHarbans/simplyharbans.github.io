# One booking, two verdicts

This [synthetic export](cedar.json) was downloaded by the 390 px browser journey in [Actions run 49384229783](https://github.com/SimplyHarbans/simplyharbans.github.io/actions/runs/49384229783). The case contains no real customer data. It exercises the manual request path, interrupted confirmation, retry, invoice hold, correction and closure.

| Evidence | Value |
| --- | --- |
| Portfolio revision | `fc33a470dd7647d12987fe7577cc23c01f88f44b` |
| Reviewer revision | [3a0ddaf4](https://github.com/SimplyHarbans/timbre-acceptance/tree/3a0ddaf4552f820bcaa41f482f4176347c78068a/workspace-review) |
| Original SHA-256 | `dc1d137a142f4725cd87a57b5a24437f06d080c8338a2c656ffdd3d72c6408ae` |
| Expected | PASS · one Cedar booking at NOK 270 per hour for two hours |
| Negative control | HOLD · all three billing fields changed to NOK 330 |

From the website repository root, use a fresh directory for the checker. Python 3.11 or later is sufficient.

```sh
review=$(mktemp -d)
git clone --quiet https://github.com/SimplyHarbans/timbre-acceptance.git "$review"
git -C "$review" checkout --quiet --detach 3a0ddaf4552f820bcaa41f482f4176347c78068a
python3 scripts/verify_exports.py "$review/workspace-review/check_workspace.py" --example
```

The test proves agreement between a browser export and a separately maintained tariff and lifecycle check. It does not authenticate the operator or establish actual collection of money. [Inspect the browser steps](../guided-browser.cjs) or [make a new booking](https://simplyharbans.github.io/workspace/#/demo).
