"""Black-box CLI tests with synthetic data only."""

import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest


SCRIPT = Path(__file__).with_name("verify.py")


def row(ref="A", minor=1, currency="NOK", row_id="X"):
    return {"id": row_id, "ref": ref, "currency": currency, "minor": minor}


def export(statement=None, ledger=None, decision="READY", findings=(("A", "MATCH"),)):
    return {
        "schema": "clearing-desk/v1",
        "statement": [row()] if statement is None else statement,
        "ledger": [row()] if ledger is None else ledger,
        "decision": decision,
        "findings": [{"ref": ref, "code": code} for ref, code in findings],
    }


class VerifyTests(unittest.TestCase):
    def check(self, data, valid=True):
        payload = data if isinstance(data, bytes) else json.dumps(data).encode()
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "export.json"
            path.write_bytes(payload)
            result = subprocess.run(
                [sys.executable, str(SCRIPT), str(path)],
                capture_output=True, text=True, timeout=5,
            )
        if valid:
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual(result.stdout.strip(), "OK: " + data["decision"])
        else:
            self.assertNotEqual(result.returncode, 0, result.stdout)
            self.assertTrue(result.stderr.startswith("INVALID:"), result.stderr)

    def test_replay_and_side_scoped_ids(self):
        self.check(export([row()] * 200, [row()] * 200))
        self.check(export(ledger=[row(row_id="Y")]))
        self.check(export(ledger=[row("B")], decision="HOLD",
                          findings=[("A", "MISSING"), ("B", "UNEXPECTED")]))

    def test_conflicting_or_invalid_replay(self):
        for side in ("statement", "ledger"):
            for change in (row("B"), row(minor=2), row(currency="EUR"),
                           row(minor=True), row(minor=1.0)):
                with self.subTest(side=side, change=change):
                    data = export()
                    data[side].append(change)
                    self.check(data, valid=False)

    def test_duplicate_precedes_absence_and_mismatch(self):
        pair = [row(), row(row_id="Y")]
        other = [row(minor=2, currency="USD")]
        for left, right in ((pair, []), (pair, other), (other, pair), (pair, pair)):
            with self.subTest(left=left, right=right):
                self.check(export(left, right, "HOLD", [("A", "DUPLICATE")]))
        self.check(export([row("B")], pair, "HOLD",
                          [("A", "DUPLICATE"), ("B", "MISSING")]))

    def test_currency_precedes_amount(self):
        data = export(ledger=[row(minor=2, currency="EUR")], decision="HOLD",
                      findings=[("A", "CURRENCY")])
        self.check(data)
        data["findings"][0]["code"] = "AMOUNT"
        self.check(data, valid=False)

    def test_offset_amount_errors(self):
        data = export([row("A", 5), row("B", 5, row_id="Y")],
                      [row("B", 6, row_id="Y"), row("A", 4)],
                      "HOLD", [("A", "AMOUNT"), ("B", "AMOUNT")])
        self.check(data)
        data["decision"] = "READY"
        for item in data["findings"]:
            item["code"] = "MATCH"
        self.check(data, valid=False)

    def test_wrong_approval_or_hold(self):
        data = export(ledger=[], decision="HOLD", findings=[("A", "MISSING")])
        self.check(data)
        data["decision"] = "READY"
        self.check(data, valid=False)
        self.check(export(decision="HOLD"), valid=False)

    def test_one_mismatch_requires_hold_even_with_matches(self):
        data = export([row(), row("B", row_id="Y")], [row()],
                      "HOLD", [("A", "MATCH"), ("B", "MISSING")])
        self.check(data)
        self.check(dict(data, decision="READY"), valid=False)
        self.check(dict(data, findings=data["findings"][1:]), valid=False)

    def test_substituted_refs(self):
        self.check(export(ledger=[row("B")]), valid=False)
        self.check(export(findings=[("B", "MATCH")]), valid=False)
        self.check(export([row("B")], [row("B")]), valid=False)

    def test_exact_findings_and_ascii_order(self):
        refs = ["-", "0", "A", "A-1", "A-10", "A-2", "Z" * 32]
        rows = [row(ref, 1_000_000_000, "USD", ref) for ref in refs]
        data = export(rows[::-1], rows, "READY", [(ref, "MATCH") for ref in refs])
        self.check(data)
        items = data["findings"]
        for invalid in (items[::-1], items[:-1], items + items[:1], None, {},
                        [dict(items[0], extra=0)] + items[1:], ["MATCH"] + items[1:]):
            with self.subTest(invalid=invalid):
                self.check(dict(data, findings=invalid), valid=False)

    def test_envelope_and_array_limits(self):
        data = export()
        for key in data:
            with self.subTest(missing=key):
                incomplete = data.copy()
                del incomplete[key]
                self.check(incomplete, valid=False)
        for invalid in ([], None, dict(data, extra=0), dict(data, schema="v2"),
                        dict(data, decision=True), dict(data, statement=None),
                        dict(data, ledger={}), export([], [], "READY", []),
                        export(statement=[row()] * 201), export(ledger=[row()] * 201)):
            self.check(invalid, valid=False)

    def test_invalid_rows_even_if_both_sides_agree(self):
        invalid_rows = [None, [], dict(row(), extra=0), row(currency="GBP"),
                        row(currency=[]), row(currency="nok")]
        for key in row():
            incomplete = row()
            del incomplete[key]
            invalid_rows.append(incomplete)
        for key in ("id", "ref"):
            for value in ("", "a", "A\n", "A_", "É", "0" * 33, 1, None):
                invalid_rows.append(dict(row(), **{key: value}))
        for minor in (0, -1, 1_000_000_001, True, False, 1.0, "1", None, []):
            invalid_rows.append(row(minor=minor))
        for invalid in invalid_rows:
            with self.subTest(row=invalid):
                self.check(export([invalid], [invalid]), valid=False)

    def test_duplicate_json_keys_at_every_level(self):
        encoded = json.dumps(export()).encode()
        for field in (b'"decision": "READY"', b'"minor": 1', b'"code": "MATCH"'):
            self.check(encoded.replace(field, field + b", " + field, 1), valid=False)
        self.check(encoded.replace(b'"ref"', br'"\u0072ef": "A", "ref"', 1), valid=False)

    def test_malformed_json(self):
        encoded = json.dumps(export()).encode()
        for payload in (b"", b"{", b"\xff", encoded + b"{}", b"[" * 2000,
                        b'{"a":1,}', b'{"a":"\x01"}'):
            self.check(payload, valid=False)
        for number in (b"NaN", b"Infinity", b"-Infinity", b"1e0", b"01"):
            self.check(encoded.replace(b'"minor": 1', b'"minor": ' + number), valid=False)


if __name__ == "__main__":
    unittest.main()
