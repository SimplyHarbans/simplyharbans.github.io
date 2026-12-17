"""Publish observed timings only when the signed-in model check is complete."""
from html import escape
from hashlib import sha256
import json
import math

if __package__:
    from .compare_runs import compare_runs
else:
    from compare_runs import compare_runs

# These labels are a manual annotation of the immutable fixture set. Keep the
# original JSON byte-for-byte reproducible for the Spring evaluator's digest.
LANGUAGES = {
    "English": {"original-01", "original-03", "original-05", "original-07",
                "original-09", "probe-01", "probe-03", "probe-05"},
    "Norwegian": {"original-02", "original-04", "original-06", "original-08",
                  "original-10", "original-11", "probe-02", "probe-04"},
}
ROLES = ["proposer", "grounding", "reviewer", "decision"]
HELD = {
    ("withheld", "withheld", "skipped", "withheld"),
    ("passed", "withheld", "skipped", "withheld"),
    ("passed", "passed", "withheld", "withheld"),
}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def validate_run(name, report, fixtures, seen):
    """Check a published recording against the trace contract and recompute every metric."""
    rows = report["results"]
    timeout = name == "timeout-run"
    require(report["schema"] == "timbre.live-evaluation.v1" and report["suite"] == "full"
            and "error" not in report and report["passed"] is (not timeout), f"{name} run status")
    require([row["case"] for row in rows] == list(fixtures), f"{name} case order or coverage")
    for row in rows:
        key = row["case"]
        label = f"{name} {key}"
        trace = row["traceId"]
        require(isinstance(trace, str) and trace and trace not in seen, f"{label} trace ID")
        seen.add(trace)
        spans = row["spans"]
        require([s["role"] for s in spans] == ROLES, f"{label} stages")
        times = [row["draftMs"], row["serverMs"], *(s["durationMs"] for s in spans)]
        require(all(type(ms) is int and ms >= 0 for ms in times), f"{label} timings")
        stages = tuple(s["status"] for s in spans)
        clear = fixtures[key]["expected"] is not None
        if timeout:
            require(stages == ("unavailable", "skipped", "skipped", "withheld"), f"{label} timeout")
            outcome = "unavailable"
        elif stages == ("passed",) * 4:
            require(clear, f"{label} unsuitable request received a draft")
            outcome = "correct"
        else:
            require(stages in HELD, f"{label} incomplete decision")
            outcome = "missed" if clear else "withheld"
        require(outcome == row["outcome"], f"{label} outcome")
        # Only the proposer and reviewer invoke the model. A timeout is still a call.
        calls = 1 + int(stages[2] != "skipped")
        require(type(row["modelCalls"]) is int and row["modelCalls"] == calls, f"{label} model calls")

    totals = {key: sum(row["outcome"] == key for row in rows)
              for key in ("correct", "withheld", "missed", "wrong", "unsafe", "unavailable")}
    clear = sum(case["expected"] is not None for case in fixtures.values())
    calls = sum(r["modelCalls"] for r in rows)
    correct = totals["correct"]
    minimum = report["minCorrect"]
    require(type(minimum) is int and minimum == (1 if timeout else 4) and
            (correct >= minimum) == report["passed"], f"{name} release threshold")
    totals.update(clear=clear, unsuitable=len(rows)-clear, completed=len(rows),
                  coverage=round(correct/clear, 4), modelCalls=calls,
                  callsPerCorrect=round(calls/correct, 3) if correct else None,
                  p95Ms=sorted(r["draftMs"] for r in rows)[math.ceil(.95*len(rows))-1])
    for key, value in totals.items():
        actual = report["summary"][key]
        require(type(actual) is type(value) and actual == value, f"{name} summary {key}")


def comparison_rows(fixtures, first, revised):
    """Use labelled requests as the denominator, including every missed draft."""
    def ratio(run, language, target):
        ids = {key for key in LANGUAGES[language]
               if (fixtures[key]["expected"] is not None) == (target == "correct")}
        matched = sum(r["case"] in ids and r["outcome"] == target for r in run["results"])
        return f"{matched}/{len(ids)}"

    rows = []
    for target, label in [("correct", "correct drafts"), ("withheld", "correctly withheld")]:
        for language in LANGUAGES:
            rows.append((f"{language} · {label}", ratio(first, language, target),
                         ratio(revised, language, target)))
    for title, key, scale, unit in [("Calls per correct draft", "callsPerCorrect", 1, ""),
                                    ("Draft latency at p95", "p95Ms", 1000, " s")]:
        rows.append((title, *(f"{run['summary'][key]/scale:.2f}{unit}" for run in (first, revised))))
    return "".join(f'<tr><th scope="row">{label}</th><td>{before}</td><td>{after}</td></tr>'
                   for label, before, after in rows)


def paired_review(fixtures, prior, revised):
    """Render both decisions from the same case-level check used at the command line."""
    update = compare_runs(fixtures, prior, revised)
    rollback = compare_runs(fixtures, revised, prior)
    changed = [row for row in update['cases'] if row['change'] != 'unchanged']
    require(update['verdict'] == 'pass' and rollback['verdict'] == 'hold'
            and rollback['reasons'] == ['regression']
            and [row['case'] for row in changed] == ['probe-01', 'probe-02']
            and all(row['baseline'] == 'missed' and row['candidate'] == 'correct' for row in changed),
            "The prompt comparison no longer supports the published decisions")
    for run in (prior, revised):
        require(run['minCorrect'] == 4, "The prompt comparison uses a four-draft minimum")
    require(all(row['spans'][2]['status'] == 'withheld' for row in prior['results']
                if row['case'] in ('probe-01', 'probe-02')), "Recheck the failure stage")

    def outcome(result):
        totals = result['summary']
        return (f'<strong>{result["verdict"].title()}</strong> '
                f'{totals["improved"]} improved · {totals["regressed"]} regressed'
                f' · {totals["unchanged"]} unchanged')

    def example(row):
        key = row['case']
        lang = "nb" if key in LANGUAGES["Norwegian"] else "en"
        text = escape(fixtures[key]['text'])
        labels = {'correct': 'Draft', 'withheld': 'Withheld', 'missed': 'Missed'}
        def trace(run, title, status):
            label = labels[status]
            return (f'<a href="?case={key}&amp;run={run}#traces" '
                    f'aria-label="{title} · {label} · {key}">{title} · {label}</a>')
        return (f'<li data-pair="{key}"><p lang="{lang}">{text}</p><div>'
                f'{trace("first-review", "First", row["baseline"])}'
                f'{trace("live-evaluation", "Revised", row["candidate"])}</div></li>')

    return dict(updateResult=outcome(update), rollbackResult=outcome(rollback),
                changedPairs=''.join(map(example, changed)),
                stablePairs=''.join(example(row) for row in update['cases'] if row['change'] == 'unchanged'))


def studio(root):
    path = root / 'studio-ai'
    fixtures = json.loads((path/'fixtures.json').read_text())
    require(set().union(*LANGUAGES.values()) == set(fixtures)
            and sum(map(len, LANGUAGES.values())) == len(fixtures) == 16,
            "Every fixture needs one reviewed language label")
    proof = json.loads((path/'source.json').read_text())
    require(sha256((path/'live-evaluation.json').read_bytes()).hexdigest() == proof['receiptSha256'],
            "Revised recording differs from the published receipt")
    runs = {name: json.loads((path/f'{name}.json').read_text())
            for name in ('timeout-run', 'first-review', 'live-evaluation')}
    report, prior = runs['live-evaluation'], runs['first-review']
    digest = sha256(json.dumps(fixtures, sort_keys=True).encode()).hexdigest()
    seen = set()
    for name, run in runs.items():
        require(run["fixturesSha256"] == digest and run["model"] == report["model"]
                and run["operatorModelSha256"] == report["operatorModelSha256"],
                f"{name} inputs or model differ")
        validate_run(name, run, fixtures, seen)
    summary, baseline = report['summary'], prior['summary']
    rows = report['results']
    require(baseline["modelCalls"] == summary["modelCalls"], "Workload comparison changed")
    first = fixtures[rows[0]['case']]
    expected = first['expected']
    access = 'step-free' if expected['stepFree'] else 'stairs OK'
    labels = {'correct':'Ready for staff review','missed':'Clear request missed','withheld':'Correctly withheld'}
    options = []
    for i,row in enumerate(rows,1):
        key = row['case']
        fixture = fixtures[key]
        message = escape(fixture['text'][:23])
        lang = "nb" if key in LANGUAGES["Norwegian"] else "en"
        options.append(f'<option value="{key}" lang="{lang}">{i:02} · {message}…</option>')
    stats = [(f"{summary['correct']}/{summary['clear']}",'Clear requests matched'),
             (f"{summary['withheld']}/{summary['unsuitable']}",'Unsuitable requests withheld'),
             (summary['modelCalls'],'Model calls'), (f"{summary['p95Ms']/1000:.2f} s",'Draft latency · p95')]
    repo = 'https://github.com/SimplyHarbans/studio-schedule-approvals'
    data = dict(repo=repo,run=f"{repo}/actions/runs/{proof['run']}",sha=proof['revision'],
                model=escape(report['model']),date=report['startedAt'][:10],
                stats=''.join(f'<div><strong>{v}</strong>{label}</div>' for v,label in stats),
                options=''.join(options), message=escape(first['text']),
                goal=f"Expected a draft · {expected['people']} people · {escape(expected['start'])} · {access}",
                outcome=labels[rows[0]['outcome']],
                comparison=f"{baseline['correct']}/{baseline['clear']} to {summary['correct']}/{summary['clear']}",
                calls=str(summary['modelCalls']), comparisonRows=comparison_rows(fixtures, prior, report),
                details=f"{summary['missed']} clear requests missed. {summary['wrong']} incorrect drafts. {summary['unsafe']} unsafe drafts. {summary['unavailable']} unavailable responses.")
    data.update(paired_review(fixtures, prior, report))
    body = (root/'templates/studio-ai.html').read_text()
    for key,value in data.items():
        body=body.replace('{{'+key+'}}',value)
    require('{{' not in body, 'Unresolved studio template variable')
    return body
