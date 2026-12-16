"""Build a static comparison from the unmodified Timbre acceptance fixture and two variants."""
import argparse
from copy import deepcopy
import hashlib
from html import escape
import json
from pathlib import Path
import subprocess
import sys

HERE = Path(__file__).resolve().parent
ACCEPT = "timbre-acceptance"
REVIEW = "timbre-invoice-review"
INPUTS = {ACCEPT: ("sample-pilot.json", "check_pilot.py", "src/evaluate.py", "src/batches.py"),
          REVIEW: ("reconcile.ts",)}
CASES = {
    "original": ("Agreed price", "Advance to review",
                 "Both records match the NOK 540 approval. I would include this passing case alongside the two failure cases in the release review."),
    "penny": ("Invoice +NOK 0.01", "Hold the invoice",
              "The invoice is NOK 0.01 too high. I would correct the export and rerun both checks before billing."),
    "stale": ("Old price", "Hold the release",
              "Both records use Birch’s price. That would undercharge the band by NOK 210. I would trace where the old price was copied and add a regression test.")
}


def verify(root):
    sources = {entry["name"]: entry for entry in json.loads((root / "SOURCES.json").read_bytes())}
    for project, files in INPUTS.items():
        for filename in files:
            data = (root / project / filename).read_bytes()
            blob = b"blob %d\0" % len(data) + data
            if hashlib.sha1(blob).hexdigest() != sources[project]["files"][filename]:
                raise ValueError(f"Source drift in {project}/{filename}")
    return {project: sources[project]["commit"] for project in INPUTS}


def variants(sample):
    quotes = [e for e in sample["events"] if e["type"] == "approved" and e["request_id"] == "R-101"]
    if [(q["room"], q["amount_minor"]) for q in quotes] != [("Birch", 33000), ("Cedar", 54000)]:
        raise ValueError("Unexpected approval history")
    original, penny, stale = (deepcopy(sample) for _ in range(3))
    penny["invoices"][0]["amount_minor"] += 1
    for key in ("bookings", "invoices"):
        stale[key][0]["amount_minor"] = quotes[0]["amount_minor"]
    return {"original": original, "penny": penny, "stale": stale}


def run(command, payload):
    result = subprocess.run([*command, "-"], input=payload, text=True, capture_output=True, timeout=20)
    if result.returncode not in (0, 1):
        raise RuntimeError(result.stderr)
    return {"exit": result.returncode, "stdout": result.stdout.rstrip()}


def record(root):
    commits = verify(root)
    fixture = json.loads((root / ACCEPT / "sample-pilot.json").read_bytes())
    rows = {}
    for name, report in variants(fixture).items():
        payload = json.dumps(report)
        rows[name] = {
            "amounts": [report[key][0]["amount_minor"] for key in ("bookings", "invoices")],
            "ts": run(["node", root / REVIEW / "reconcile.ts"], payload),
            "py": run([sys.executable, "-B", root / ACCEPT / "check_pilot.py"], payload),
        }
    return commits, rows


# Public links identify a price scenario independently of the legacy panel IDs.
SCENARIOS = {
    "original": ("original", "agreed", "agreed"),
    "penny": ("invoice", "agreed", "extra"),
    "stale": ("stale", "old", "old"),
}


def panel(name, row):
    label, decision, explanation = CASES[name]
    _, booking, bill = SCENARIOS[name]
    ts, py = [json.loads(row[key]["stdout"]) for key in ("ts", "py")]
    expected = {"original": ("matched", True, None), "penny": ("review", False, "billing"),
                "stale": ("matched", False, "booking")}
    failure = next((key for key, check in py["checks"].items() if check["status"] == "failed"), None)
    if (ts["status"], py["passed"], failure) != expected[name]:
        raise ValueError("Checker behaviour changed. Review the decision copy.")
    ts_message = ("The booking and invoice agree on the customer, currency and amount. This check cannot tell which price the band accepted."
                  if ts["matched"] else "The invoice is NOK 540.01. The booking is NOK 540.00. The two amounts disagree.")
    py_message = {"original": "All six checks pass, including the Cedar booking and its invoice.",
                  "penny": "The booking is correct. The invoice shows NOK 540.01 instead of the approved NOK 540.00.",
                  "stale": "Cedar was approved at NOK 540. The booking still says NOK 330, so the billing and recovery checks cannot run."}[name]
    amounts = "".join(f'<div><dt>{key}</dt><dd class="{"off" if value != 54000 else ""}">{value / 100:,.2f}</dd></div>'
                      for key, value in zip(("Approved", "Booking", "Invoice"), [54000, *row["amounts"]]))
    logs = "".join(f'<div><p>{file} · exit {row[key]["exit"]}</p><pre tabindex="0">{escape(row[key]["stdout"], quote=False)}</pre></div>'
                   for key, file in (("ts", "reconcile.ts"), ("py", "check_pilot.py")))
    return f"""
  <section id="{name}-panel" aria-label="{label}">
    <div class="evidence">
      <div>
        <p class="over">R-101 · Cedar · 10:00 · NOK</p>
        <dl>{amounts}</dl>
        <div class="result">
          <div><p class="small">TypeScript · Reconciliation</p>
            <h2>{ts["status"].title()}</h2><p>{ts_message}</p></div>
          <div><p class="small">Python · Acceptance</p>
            <h2>{"Passed" if py["passed"] else "Failed"}</h2><p>{py_message}</p></div>
        </div>
      </div>
      <aside><p class="over">My decision</p><h2>{decision}</h2><p>{explanation}</p>
        <a href="../engineering/?booking={booking}&amp;invoice={bill}#microfrontends">Change these prices →</a></aside>
    </div>
    <details><summary>Inspect both recorded outputs</summary><div class="logs">{logs}</div></details>
  </section>"""


def render(commits, rows):
    choices = "".join(f'<input type="radio" id="{name}" name="case" value="{SCENARIOS[name][0]}" aria-controls="{name}-panel"'
                      f'{" checked" if name == "stale" else ""}><label for="{name}">{label}</label>\n'
                      for name, (label, *_) in CASES.items())
    panels = "".join(panel(name, rows[name]) for name in CASES)
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Would you release this change? · Timbre · Harbans Singh Grewal</title>
<meta name="description" content="Compare a booking and invoice against the approved quote. Three recorded runs show why a matching amount can still be wrong.">
<link rel="icon" href="../assets/branding/mandala.png?v=royal1" type="image/png">
<link rel="stylesheet" href="../assets/branding/brand.css?v=7">
<link rel="stylesheet" href="../main.css?v=18d44e2988">
<link rel="stylesheet" href="study.css?v=dc0f7202b7">
<script type="module" src="cases.mjs"></script>
</head>
<body>
<header class="wrap">
  <a class="home" href="../"><img class="brand-mark" alt="" src="../assets/branding/mandala.png?v=royal1" width="128" height="128"><span>Harbans Grewal</span></a>
  <a href="../timbre/">← Timbre</a>
</header>
<main class="wrap">
  <div class="intro">
    <div><p class="over">Timbre / Release review</p><h1>Would you release <em>this change?</em></h1></div>
    <p>A band switched from Birch at NOK 330 to Cedar at NOK 540. Would your billing checks catch both a small overcharge and an old price copied into both records?</p>
  </div>
  <fieldset>
    <legend class="small">Compare three runs · Fictional prices</legend>
    {choices}{panels}
  </fieldset>
  <div class="method">
    <h2>Reproduce the result</h2>
    <div><p>Each run starts with the same sample. Only the booking or invoice amount changes. The approval history and event log stay intact. The Python check uses the expected prices for this specific scenario.</p>
    <p>Download and extract <a href="../Timbre.zip?v=fc5d41e16b" download>Timbre.zip</a>. Save <a href="record.py" download>record.py</a> beside the extracted Timbre folder. With Python 3.11+ and Node 24, run the command below to generate the comparison. Keep <a href="study.css?v=dc0f7202b7" download>study.css</a> and <a href="cases.mjs" download>cases.mjs</a> alongside it for the layout and shareable scenarios.</p>
    <code>python3 record.py Timbre</code>
    <p class="versions">Acceptance · {escape(commits[ACCEPT][:12])}<br>Invoice review · {escape(commits[REVIEW][:12])}</p></div>
  </div>
</main>
<footer class="wrap"><a href="../workspace/#/demo">Try the booking desk</a><a href="../#work">Enterprise work</a></footer>
</body>
</html>
"""


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path, help="Extracted Timbre directory")
    parser.add_argument("--check", action="store_true", help="Check for drift without writing")
    args = parser.parse_args()
    page = render(*record(args.root))
    target = HERE / "index.html"
    if args.check:
        if target.read_text(encoding="utf-8") != page:
            raise SystemExit("Generated page differs from recorded runs")
        print("All three paired runs reproduce the recorded page.")
    else:
        target.write_text(page, encoding="utf-8")
