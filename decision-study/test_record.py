"""Run with unittest discovery or python3 -B decision-study/test_record.py [unpacked/Timbre]."""
from hashlib import sha1, sha256
from io import BytesIO
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest
from zipfile import ZipFile

import record


TIMBRE_SHA256 = "fc5d41e16b36c342102f2f4612981e4da2617cdd2449fee10e7ac5e04249347b"


def bundled_inputs(directory):
    # Both checkers execute local code. Verify the same bytes that we unpack.
    data = (record.HERE.parent / "Timbre.zip").read_bytes()
    if sha256(data).hexdigest() != TIMBRE_SHA256:
        raise ValueError("Timbre.zip failed SHA-256 verification")
    with ZipFile(BytesIO(data)) as archive:
        archive.extract("Timbre/SOURCES.json", directory)
        for project, filenames in record.INPUTS.items():
            for filename in filenames:
                archive.extract(f"Timbre/{project}/{filename}", directory)
    return Path(directory) / "Timbre"


class Study(unittest.TestCase):
    extracted = None

    @classmethod
    def setUpClass(cls):
        cls.root = cls.extracted
        if cls.root is None:
            directory = cls.enterClassContext(TemporaryDirectory(prefix="timbre-study-"))
            cls.root = bundled_inputs(directory)
        cls.commits, cls.rows = record.record(cls.root)

    def test_offline_sources_and_price_control(self):
        with ZipFile(record.HERE.parent / "Timbre.zip") as archive:
            projects = json.loads(archive.read("Timbre/SOURCES.json"))
            expected = {"Timbre/SOURCES.json", "Timbre/Invoice-review.html", "Timbre/START-HERE.md"}
            for project in projects:
                for filename, blob_id in project["files"].items():
                    path = f"Timbre/{project['name']}/{filename}"
                    data = archive.read(path)
                    header = f"blob {len(data)}\0".encode("ascii")
                    self.assertEqual(sha1(header + data).hexdigest(), blob_id, path)
                    expected.add(path)
            self.assertCountEqual(archive.namelist(), expected)
            self.assertIn(b"Add NOK 0.01", archive.read("Timbre/Invoice-review.html"))

    def test_inputs(self):
        sample = json.loads((self.root / record.ACCEPT / "sample-pilot.json").read_bytes())
        for key, case in record.variants(sample).items():
            for part in ("bookings", "invoices"):
                case[part][0]["amount_minor"] = 54000
            self.assertEqual(sample, case, key)

    def test_decisions(self):
        for key, expected in (("original", (0, 0)), ("penny", (1, 1)), ("stale", (0, 1))):
            self.assertEqual(tuple(self.rows[key][tool]["exit"] for tool in ("ts", "py")), expected)
        self.assertEqual(json.loads(self.rows["stale"]["ts"]["stdout"])["matched_minor"], 33000)
        checks = json.loads(self.rows["stale"]["py"]["stdout"])["checks"]
        self.assertEqual(checks["booking"]["status"], "failed")
        for check in ("billing", "recovery"):
            self.assertEqual(checks[check], {"status": "blocked", "by": ["booking"]})
        self.assertEqual(json.loads(self.rows["penny"]["ts"]["stdout"])["exceptions"][0]["issues"], ["amount_mismatch"])

    def test_published_page(self):
        page = record.render(self.commits, self.rows)
        self.assertEqual(page, (record.HERE / "index.html").read_text(encoding="utf-8"))
        styles = (record.HERE / "study.css").read_text(encoding="utf-8")
        for key in self.rows:
            self.assertIn(f'id="{key}-panel"', page)
            self.assertIn(f'for="{key}"', page)
            self.assertIn(f'#{key}:checked~#{key}-panel', styles)


if __name__ == "__main__":
    if len(sys.argv) > 1 and not sys.argv[1].startswith("-"):
        Study.extracted = Path(sys.argv.pop(1))
    unittest.main()
