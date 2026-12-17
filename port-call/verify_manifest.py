"""Replay a synthetic Cargo Planner v2 export offline. No booking is authorised.

Run with a JSON file path or - for stdin. Exit 0 verifies the evidence (even
for a blocked request), 1 holds an inconsistent export, 2 rejects invalid input.
"""
import argparse
from itertools import product
import json
from pathlib import Path
import sys


# The export supplies only the scenario selectors. Check its copy of every rule.
PORTS = ["Oslo", "Gothenburg", "Aarhus"]
LOTS = [
    dict(id="A1", name="Paper", units=12, ports=[0, 1, 2]),
    dict(id="B2", name="Machinery", units=20, ports=[1]),
    dict(id="C3", name="Glass", units=18, ports=[2]),
    dict(id="D4", name="Timber", units=8, ports=[1]),
    dict(id="E5", name="Ceramics", units=10, ports=[2]),
    dict(id="F6", name="Textiles", units=6, ports=[1, 2]),
]
LEGEND = (
    "Synthetic scenario only. Port indices are zero-based. -1 means waitlist. "
    "Capacity includes unavailable stops. Loadable counts only permitted spaces. "
    "Each waitlist alternative requires that shipment to sail. Null means no eligible pickup."
)


def enumerate_plans(loadable):
    """Check all 3**6 assignments in schedule order, with waiting last."""
    plans, prefixes = [], set()
    # Oslo always discharges only. Any valid prefix can finish by waiting.
    for count, assignment in enumerate(product((1, 2, -1), repeat=len(LOTS)), start=1):
        free = loadable.copy()
        for i, port in enumerate(assignment):
            prefixes.add((i, *free))
            if port == -1:
                continue
            lot = LOTS[i]
            if port not in lot["ports"] or free[port] < lot["units"]:
                break
            free[port] -= lot["units"]
        else:
            plans.append(dict(assignment=list(assignment), volume=sum(loadable) - sum(free),
                              orders=len(LOTS) - assignment.count(-1)))
    return plans, len(prefixes), count


def replay(incident, objective, priority):
    if incident not in ("clear", "withdraw", "conflict", "late"):
        raise ValueError("Unknown incident")
    if objective not in ("volume", "orders"):
        raise ValueError("Unknown objective")
    capacity = [40, 20, 18 if incident == "late" else 30]
    holds = {0: "No loading in Oslo"}
    if incident == "withdraw":
        holds[1] = "No loading in Gothenburg"
    if incident == "conflict":
        holds[2] = "The notices disagree"
    loadable = [0 if p in holds else n for p, n in enumerate(capacity)]

    def check(lot, p):
        if p not in lot["ports"]:
            return "Outside pickup agreement"
        if p in holds:
            return holds[p]
        return "Eligible" if lot["units"] <= capacity[p] else "Too little space"

    checks = [[check(lot, p) for p in range(len(PORTS))] for lot in LOTS]
    plans, states, count = enumerate_plans(loadable)
    first = plans[0]  # Earliest feasible completion takes each first available pickup.
    other = "volume" if objective == "orders" else "orders"
    plans.sort(key=lambda a: (a[objective], a[other]), reverse=True)  # Stable on ties.
    plan = plans[0]
    waitlist = []
    for i, lot in enumerate(LOTS):
        if plan["assignment"][i] == -1:
            alternative = next((a for a in plans if a["assignment"][i] != -1), None)
            waitlist.append(dict(id=lot["id"], alternative=alternative))

    selected = next((item for item in waitlist if item["id"] == priority), None)
    if selected is None:
        raise ValueError("Expected a waitlisted priority for this scenario")
    alternative = selected["alternative"]
    changes = []
    if alternative:
        for lot, before, after in zip(LOTS, plan["assignment"], alternative["assignment"]):
            if before != after:
                changes.append(dict(id=lot["id"], before=before, after=after))
    review = dict(status="feasible" if alternative else "blocked", changes=changes)
    return dict(schema="port-call.what-if.v2", voyage="NS-204", ports=PORTS, lots=LOTS,
                incident=incident, objective=objective, priority=priority, capacity=capacity,
                loadable=loadable, checks=checks, first=first, plan=plan, states=states,
                waitlist=waitlist, review=review, legend=LEGEND), count


def differences(expected, actual, path=""):
    """Compare JSON values strictly. In Python, True == 1 and False == 0."""
    if path.endswith(".alternative") and (expected is None or actual is None):
        if expected is not actual:
            if actual is not None and not isinstance(actual, dict):
                raise ValueError(f"Expected a plan or null at {path}")
            yield path
    elif type(actual) is not type(expected):
        raise ValueError(f"Invalid type at {path}")
    elif isinstance(expected, dict):
        if expected.keys() != actual.keys():
            raise ValueError(f"Missing or unexpected fields in {path or 'manifest'}")
        for key, value in expected.items():
            yield from differences(value, actual[key], f"{path}.{key}" if path else key)
    elif isinstance(expected, list):
        if len(expected) != len(actual):
            yield path
        for i, (left, right) in enumerate(zip(expected, actual)):
            yield from differences(left, right, f"{path}[{i}]")
    elif expected != actual:
        yield path


def verify(document, expect_priority=None):
    if not isinstance(document, dict) or document.get("schema") != "port-call.what-if.v2":
        raise ValueError("Expected port-call.what-if.v2. Re-export v1 scenarios to include the priority.")
    expected, count = replay(document.get("incident"), document.get("objective"), document.get("priority"))
    # B2 and F6 can produce the very same changes. Compare the independent
    # request separately from replaying the scenario recorded in the file.
    if expect_priority is not None:
        expected["priority"] = expect_priority
    mismatches = list(differences(expected, document))
    if mismatches:
        return dict(verdict="hold", mismatches=mismatches)
    return dict(verdict="verified", incident=expected["incident"], objective=expected["objective"],
                priority=expected["priority"], assignmentsChecked=count, review=expected["review"])


def unique_keys(pairs):
    obj = dict(pairs)
    if len(obj) != len(pairs):
        raise ValueError("Duplicate JSON key")
    return obj


def invalid_number(_):
    raise ValueError("Only integer numbers are supported")


class ManifestParser(argparse.ArgumentParser):
    def error(self, message):
        raise ValueError(message)  # Keep CLI errors in the same JSON format.


def main():
    parser = ManifestParser(description=__doc__, allow_abbrev=False)
    parser.add_argument("file", help="Path to the v2 JSON export, or - for stdin")
    parser.add_argument("--expect-priority", choices=[lot["id"] for lot in LOTS],
                        action="append", default=[], help="Shipment requested independently of this export")
    try:
        args = parser.parse_args()
        if len(args.expect_priority) > 1:
            raise ValueError("Specify --expect-priority only once")
        raw = sys.stdin.buffer.read() if args.file == "-" else Path(args.file).read_bytes()
        document = json.loads(raw.decode("utf-8"), object_pairs_hook=unique_keys,
                              parse_constant=invalid_number, parse_float=invalid_number)
        report = verify(document, *args.expect_priority)
    except (ValueError, OSError, RecursionError) as exc:
        report = dict(verdict="invalid", error=str(exc))
    print(json.dumps(report))
    return {"verified": 0, "hold": 1, "invalid": 2}[report["verdict"]]


if __name__ == "__main__":
    raise SystemExit(main())
