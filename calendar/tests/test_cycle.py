import json
import sys
import tempfile
import unittest
from datetime import date
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from cycle import cycle, eligible
from engine import fingerprint, save
from google_io import load_inputs
from roster import HEADERS


class CycleTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.url = "https://district.example/calendar"
        self.data = dict(roster=[HEADERS, ["A", None, self.url, "", ""]],
                         master=[["Date", "Event", "School", "school year"],
                                 ["2026-12-21", "No School", "A", "2026-27"]],
                         history={"body": {"content": [{"paragraph": {}}]}})
        self.day = date(2026, 12, 14)

    def test_no_implicit_metadata_authentication(self):
        with patch.dict("os.environ", {}, clear=True):
            with self.assertRaises(RuntimeError):
                load_inputs()

    def test_failure_retry_resume(self):
        calls = []
        def fetch(url):
            calls.append(url)
            if len(calls) == 1:
                raise OSError("failed")
            return b"document"
        args = self.data, self.root, self.day, fetch
        self.assertEqual(cycle(*args)["failed"], [self.url])
        self.assertEqual(cycle(*args, retry=True)["failed"], [])
        self.assertEqual(cycle(*args)["status"], "review_required")
        self.assertEqual(len(calls), 2)
        state = json.loads((self.root / "state.json").read_text())
        self.assertNotIn("error", state["sources"][self.url])

    def test_year_scope_and_new_bytes(self):
        review = dict(reviewed=self.day.isoformat(), complete=True, all_pages_reviewed=True, legend=True,
                      exceptions=True, official=True, scope=[["A", "2026-27"]],
                      fingerprint=fingerprint(b"v1"),
                      rows=[dict(school="A", year="2026-27", date="2026-12-21", event="No School")])
        save(self.root / "reviews.json", {self.url: review})
        r = cycle(self.data, self.root, self.day, lambda _: b"v1")
        self.assertEqual(r["pending_scope"], [("A", "2027-28")])
        self.assertEqual(r["status"], "review_required")
        r = cycle(self.data, self.root, date(2026, 12, 21), lambda _: b"v2")
        self.assertEqual(len(r["pending_scope"]), 2)
        self.assertFalse(r["coverage"])
        self.assertFalse(eligible({"url": self.url, "scope": review["scope"]},
                                  dict(review, legend=False),
                                  {"retrieval": "retrieved", "observed": review["fingerprint"]}))

    def test_restore_and_reject_corruption(self):
        from history import PREFIX
        cycle(self.data, self.root, self.day, lambda _: b"first")
        pointer = (self.root / "checkpoint.json").read_text()
        self.data["history"]["body"]["content"] = [
            {"paragraph": {"elements": [{"textRun": {"content": PREFIX + pointer}}]}}]
        (self.root / "state.json").unlink()
        calls = []
        cycle(self.data, self.root, self.day, calls.append)
        self.assertFalse(calls)
        (self.root / "state.json").unlink()
        (self.root / "resume.json").write_text("{}")
        with self.assertRaises(ValueError):
            cycle(self.data, self.root, self.day, calls.append)

    def test_pdf_audit_proposal_and_archive(self):
        import fitz
        with fitz.open() as doc:
            doc.new_page()
            data = doc.tobytes()
        fp = fingerprint(data)
        review = dict(reviewed=self.day.isoformat(), complete=True, all_pages_reviewed=True, legend=True,
                      exceptions=True, official=True, scope=[["A", "2026-27"]],
                      fingerprint=fp,
                      rows=[dict(school="A", year="2026-27", date="2026-12-21", event="Half Day")])
        save(self.root / "reviews.json", {self.url: review})
        r = cycle(self.data, self.root, self.day, lambda _: data)
        self.assertEqual(r["audited"], [self.url])
        self.assertEqual(r["findings"][0][1]["url"], self.url)
        self.assertEqual(r["archive_pending"], [self.url])
        save(self.root / "archive-index.json", {fp["sha256"]: "existing"})
        r = cycle(self.data, self.root, self.day, lambda _: self.fail("refetched"))
        self.assertEqual(r["archive_pending"], [])
        self.assertEqual(r["findings"][0][1]["fingerprint"], fp)

    def test_old_change_held_after_lost_access(self):
        review = dict(complete=True, all_pages_reviewed=True, legend=True, official=True,
                      exceptions=True, scope=[["A", "2026-27"]], fingerprint=fingerprint(b"v1"),
                      rows=[dict(school="A", year="2026-27", date="2026-12-21", event="Half Day")])
        save(self.root / "reviews.json", {self.url: review})
        first = cycle(self.data, self.root, self.day, lambda _: b"v1")
        self.assertEqual(len(first["findings"]), 1)
        later = cycle(self.data, self.root, date(2026,12,21), lambda _: b"")
        self.assertEqual(later["findings"], [])
        self.assertEqual(later["recheck"], [first["findings"][0][0]])
