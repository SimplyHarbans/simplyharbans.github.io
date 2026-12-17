"""Compare two full Studio AI v1 receipts by case ID, without calling a model.

Exit 0 means the paired regression check passed, never release approval.
Exit 1 holds the candidate. Exit 2 means the inputs cannot be compared.
"""
import argparse
from collections import Counter
from hashlib import sha256
import json
from math import ceil
from pathlib import Path
import re


DATA = Path(__file__).resolve().parents[1] / "studio-ai"
ROLES = ["proposer", "grounding", "reviewer", "decision"]
SUCCESS = ("correct", "withheld")
BLOCKERS = ("wrong", "unsafe", "unavailable")
WITHHELD = (
    ("withheld", "withheld", "skipped", "withheld"),
    ("passed", "withheld", "skipped", "withheld"),
    ("passed", "passed", "withheld", "withheld"),
)


def require(condition, message):
    if not condition:
        raise ValueError(message)


def check_fixtures(fixtures):
    require(isinstance(fixtures, dict) and fixtures, "Expected a nonempty fixture object")
    for key, case in fixtures.items():
        require(isinstance(key, str) and key.strip() and isinstance(case, dict)
                and isinstance(case.get("text"), str) and case["text"].strip()
                and "expected" in case, f"Malformed fixture {key}")
        expected = case["expected"]
        if expected is not None:
            require(isinstance(expected, dict) and type(expected.get("people")) is int
                    and expected["people"] > 0 and type(expected.get("stepFree")) is bool
                    and isinstance(expected.get("start"), str) and expected["start"].strip(),
                    f"Malformed expectation for {key}")
    return sha256(json.dumps(fixtures, sort_keys=True).encode()).hexdigest()


def check_trace(row, clear, label):
    spans = row.get("spans")
    require(isinstance(spans, list) and all(isinstance(s, dict) for s in spans)
            and [s.get("role") for s in spans] == ROLES, f"{label}: invalid stages")
    times = [row.get("draftMs"), row.get("serverMs"), *(s.get("durationMs") for s in spans)]
    require(all(type(ms) is int and ms >= 0 for ms in times), f"{label}: invalid timings")
    stages = tuple(s.get("status") for s in spans)
    proposer, _, reviewer, _ = stages
    if stages == ("passed",) * 4:
        # The receipt omits draft fields. Only the evaluator can tell correct from wrong.
        allowed = ("correct", "wrong") if clear else ("unsafe",)
    elif stages in WITHHELD:
        allowed = ("missed",) if clear else ("withheld",)
    else:
        require((proposer in ("busy", "disabled", "unavailable")
                 and stages[1:] == ("skipped", "skipped", "withheld"))
                or (reviewer in ("busy", "unavailable")
                    and stages == ("passed", "passed", reviewer, "withheld")),
                f"{label}: incomplete decision")
        allowed = ("unavailable",)
    require(row.get("outcome") in allowed, f"{label}: outcome contradicts fixture or trace")
    calls = sum(status in ("passed", "withheld", "unavailable") for status in (proposer, reviewer))
    require(type(row.get("modelCalls")) is int and row["modelCalls"] == calls,
            f"{label}: invalid model calls")


def index_run(name, run, fixtures, digest):
    require(isinstance(run, dict) and run.get("schema") == "timbre.live-evaluation.v1"
            and run.get("suite") == "full" and "error" not in run, f"{name}: expected full v1 run")
    require(run.get("fixturesSha256") == digest, f"{name}: fixture digest mismatch")
    require(isinstance(run.get("model"), str) and run["model"].strip()
            and isinstance(run.get("operatorModelSha256"), str)
            and re.fullmatch("[0-9a-f]{64}", run["operatorModelSha256"]),
            f"{name}: missing or invalid model identity")
    require(isinstance(run.get("results"), list), f"{name}: missing results")
    outcomes, traces = {}, set()
    for row in run["results"]:
        require(isinstance(row, dict) and isinstance(row.get("case"), str), f"{name}: invalid row")
        key = row["case"]
        label = f"{name} {key}"
        require(key in fixtures, f"{label}: unknown case")
        require(key not in outcomes, f"{label}: duplicate case")
        trace = row.get("traceId")
        require(isinstance(trace, str) and trace.strip() and trace not in traces,
                f"{label}: missing or duplicate trace ID")
        traces.add(trace)
        check_trace(row, fixtures[key]["expected"] is not None, label)
        outcomes[key] = row["outcome"]
    missing = sorted(fixtures.keys() - outcomes.keys())
    require(not missing, f"{name}: missing cases {missing}")

    clear = sum(case["expected"] is not None for case in fixtures.values())
    minimum = run.get("minCorrect")
    require(type(minimum) is int and 1 <= minimum <= clear, f"{name}: invalid minCorrect")
    counts = Counter(outcomes.values())
    correct = counts["correct"]
    times = sorted(row["draftMs"] for row in run["results"])
    calls = sum(row["modelCalls"] for row in run["results"])
    metrics = {key: counts[key] for key in (*SUCCESS, "missed", *BLOCKERS)}
    metrics.update(clear=clear, unsuitable=len(fixtures)-clear, completed=len(outcomes),
                   coverage=round(correct/clear, 4), modelCalls=calls,
                   callsPerCorrect=round(calls/correct, 3) if correct else None,
                   p95Ms=times[ceil(.95 * len(times))-1])
    summary = run.get("summary")
    for key, value in metrics.items():
        require(isinstance(summary, dict) and key in summary and summary[key] == value
                and (type(summary[key]) is type(value)
                     or (type(value) is float and type(summary[key]) is int)),
                f"{name}: inconsistent summary {key}")
    passed = correct >= minimum and not any(counts[key] for key in BLOCKERS)
    require(run.get("passed") is passed, f"{name}: inconsistent passed flag")
    return outcomes


def compare_runs(fixtures, baseline, candidate):
    """Return a JSON-ready comparison of loaded objects. Invalid inputs raise ValueError.

    A case improves or regresses only when it changes whether it met its label.
    Wrong, unsafe or unavailable candidate results block even on a previous miss.
    """
    digest = check_fixtures(fixtures)
    before = index_run("baseline", baseline, fixtures, digest)
    after = index_run("candidate", candidate, fixtures, digest)
    for field in ("model", "operatorModelSha256"):
        require(baseline[field] == candidate[field], f"Runs differ in {field}")

    cases, reasons = [], set()
    for key in fixtures:
        old, new = before[key], after[key]
        change = "unchanged"
        flags = []
        if (old in SUCCESS) != (new in SUCCESS):
            change = "improved" if new in SUCCESS else "regressed"
            if change == "regressed":
                flags.append("regression")
        if new in BLOCKERS:
            flags.append(new)
        reasons.update(flags)
        cases.append(dict(case=key, baseline=old, candidate=new, change=change, reasons=flags))

    counts = Counter(row["change"] for row in cases)
    summary = dict(total=len(cases), improved=counts["improved"], regressed=counts["regressed"],
                   unchanged=counts["unchanged"], baselineCorrect=baseline["summary"]["correct"],
                   candidateCorrect=candidate["summary"]["correct"])
    if summary["candidateCorrect"] < max(baseline["minCorrect"], candidate["minCorrect"]):
        reasons.add("below_minimum")
    return dict(verdict="hold" if reasons else "pass", reasons=sorted(reasons),
                summary=summary, cases=cases)


def unique_keys(pairs):
    obj = dict(pairs)
    require(len(obj) == len(pairs), "Duplicate JSON key")
    return obj


def read(path):
    return json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=unique_keys)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--fixtures", type=Path, default=DATA / "fixtures.json")
    parser.add_argument("--baseline", type=Path, default=DATA / "first-review.json")
    parser.add_argument("--candidate", type=Path, default=DATA / "live-evaluation.json")
    args = parser.parse_args()
    try:
        result = compare_runs(read(args.fixtures), read(args.baseline), read(args.candidate))
    except (OSError, ValueError) as exc:
        result = dict(verdict="invalid", reasons=["invalid_input"], error=str(exc))
    print(json.dumps(result, indent=2))
    return {"pass": 0, "hold": 1, "invalid": 2}[result["verdict"]]


if __name__ == "__main__":
    raise SystemExit(main())
