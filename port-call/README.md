# Cargo Planner

**A planner asks for machinery to sail. Does the proposed manifest honour that request?**

[Review the shipment changes](https://simplyharbans.github.io/port-call/?goal=orders&priority=B2#priority-review) · [See the five CSV rows](examples/NS-204-clear-orders-B2-changes.csv) · [Inspect the exported JSON](examples/NS-204-clear-orders-B2.json)

This is a fictional voyage. The original and proposed plans both carry **48 containers in four shipments**. Only ceramics keeps its original assignment.

| Change | Shipment | Containers | Optimised | With machinery |
| --- | --- | ---: | --- | --- |
| Move pickup | A1 Paper | 12 | Gothenburg | Aarhus |
| Load | B2 Machinery | 20 | Waitlist | Gothenburg |
| Defer | C3 Glass | 18 | Aarhus | Waitlist |
| Defer | D4 Timber | 8 | Gothenburg | Waitlist |
| Load | F6 Textiles | 6 | Waitlist | Aarhus |

The 26 containers coming aboard replace 26 that would otherwise have sailed. The 12 containers of paper still sail from a different port. The planner needs to check those changes with the customers before committing to a new plan.

## Check a downloaded plan

Use Python 3.11 or newer from the repository root. [The verifier](verify_manifest.py) also runs as a single file with no package installation, network connection or JavaScript runtime. The commands below use a browser export included in the repository. Replace the path with your own **Download scenario JSON** file to check another proposal.

```sh
python3 port-call/verify_manifest.py port-call/examples/NS-204-clear-orders-B2.json --expect-priority B2
```

Expect `verdict` to be `verified`, `review.status` to be `feasible`, and five changes. The file uses 0 for Oslo, 1 for Gothenburg, 2 for Aarhus and −1 for the waitlist. For a readable list of proposed changes, use **Download changes CSV** in the planner.

Now test a request for [textiles (F6)](https://simplyharbans.github.io/port-call/?goal=orders&priority=F6#priority-review). The assignments match the machinery example exactly. The following command deliberately returns a hold because the supplied file answers the machinery request.

```sh
python3 port-call/verify_manifest.py port-call/examples/NS-204-clear-orders-B2.json --expect-priority F6
```

| Exit | Verdict | Meaning |
| --- | --- | --- |
| 0 | `verified` | The recorded evidence matches the recomputed scenario and any supplied priority. |
| 1 | `hold` | The proposed data or priority disagrees. Inspect `mismatches` for the affected fields. |
| 2 | `invalid` | The checker cannot interpret the input. Older v1 downloads omit the selected shipment. Export the scenario again. |

Supply the expected priority from the original request. Without that option, the verifier checks consistency with the file’s own selection. Neither check proves who created the file or authorises a booking.

[Close Gothenburg to loads](https://simplyharbans.github.io/port-call/?goal=orders&incident=withdraw&priority=B2#priority-review) and export again. A correct record then has `verdict: verified` and `review.status: blocked`. Machinery has no other agreed pickup, so there is no replacement plan to send as CSV.

## Two ways to reach the decision

The [browser optimiser](dispatch.mjs) remembers the best remaining plan for each shipment and capacity combination. The [offline check](verify_manifest.py) enumerates 729 assignments across Gothenburg, Aarhus and the waitlist. It independently applies the six pickup agreements, usable capacity and terminal restrictions. It reconstructs the first feasible plan, the best plan, every waitlist alternative and the changes for the requested shipment.

The primary goal is either shipment count or container count. The other measure breaks ties, then shipment and port order decide. The exhaustive approach works here because the manifest has six shipments. Every extra shipment triples the search space.

Run the [planner tests](../dispatch.test.mjs) and [export checks](../manifest-review.test.mjs) with Node.js 24 and Python 3.11+. The tests cover 25 selectable priorities across four port conditions and two goals, including eight blocked selections. The [browser test](../workspace/evidence/cargo-review.cjs) downloads the files and checks the chosen shipment against the independent verifier.

```sh
node --test dispatch.test.mjs manifest-review.test.mjs
```

[Why two spaces stay empty](https://simplyharbans.github.io/blog/cargo-priority/) · [Separate single-booking recovery exercise](https://simplyharbans.github.io/port-call/#planner) · [Portfolio](https://simplyharbans.github.io/)
