import sys
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from targeted import targeted_changes
from discovery import candidates


class TargetedTests(unittest.TestCase):
    def setUp(self):
        self.urls = ["https://district.example/calendar.pdf", "https://district.example/feed"]
        self.manifest = [dict(url=url, scope=[["A", "2026-27"]]) for url in self.urls]
        self.state = {"sources": {url: dict(retrieval="retrieved", observed={"sha256": "x"})
                                  for url in self.urls}}
        self.item = dict(date="2027-03-05", school="A", year="2026-27", old=None,
                         new="No School", reason="Workday", official=True,
                         evidence={url: {"sha256": "x"} for url in self.urls})

    def check_item(self, rows=()):
        return targeted_changes([self.item], self.manifest, self.state, rows)

    def test_multisource(self):
        self.assertEqual(len(self.check_item()[0]), 1)
        self.state["sources"][self.urls[1]]["observed"] = {"sha256": "new"}
        self.assertEqual(len(self.check_item()[1]), 1)

    def test_wrong_school(self):
        self.manifest[0]["scope"] = [["B", "2026-27"]]
        self.assertFalse(self.check_item()[0])

    def test_master_changed(self):
        row = dict(school="A", year="2026-27", date="2027-03-05", event="Half Day")
        self.assertTrue(self.check_item([row])[1])
        row["event"] = "No School"
        self.assertEqual(self.check_item([row]), ([], []))

    def test_wrong_year(self):
        self.item["date"] = "2028-03-05"
        with self.assertRaises(ValueError):
            self.check_item()

    def test_calendar_label_only(self):
        html = br'<html><a href=\"https://aptg.co/abc\">2026-2027 One-Page Calendar</a>'
        self.assertEqual(candidates(self.urls[0], html, ["2026-27"]), ["https://aptg.co/abc"])
