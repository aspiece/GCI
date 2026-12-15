import subprocess
import datetime as dt
import json
from pathlib import Path
import tempfile
import unittest

from maintenance import ROOT, ZONE, digest, load, plan, rotation, validate


class Maintenance(unittest.TestCase):
    def test_rotation(self):
        day = dt.date(2026, 12, 14)
        rows = [{"name": str(i)} for i in range(218)]
        self.assertEqual(len(rotation(rows, day)), 32)
        for offset in range(7):
            now = day + dt.timedelta(days=offset)
            selected = rotation(rows, now)
            for s in rows:
                if s["name"] in selected:
                    self.assertNotIn("lastAttemptedDate", s)
                    s["lastAttemptedDate"] = str(now)
        self.assertTrue(all("lastAttemptedDate" in s for s in rows))

    def test_resume_only_identical_reviews(self):
        day = dt.datetime.now(ZONE).date()
        board, roster, _ = load(ROOT)
        row = board["jobs"][0]
        e = dict(after=digest(row), url=row["url"], reason="reviewed",
                 observedAt=dt.datetime.now(ZONE).isoformat())
        saved = {"date":str(day),"maintenance":{"outcomes":{row["id"]:e}}}
        def todo():
            return plan(board, roster, json.loads(json.dumps(saved)), day)["vacancies"]
        self.assertEqual(len(todo()),len(board["jobs"])-1)
        row["experience"] += " changed"
        self.assertIn(row["id"],todo())
        row["url"] += "/changed"
        self.assertIn(row["id"],todo())

    def test_duplicate_rejected(self):
        board, _, _ = load(ROOT)
        with tempfile.TemporaryDirectory() as directory:
            p = Path(directory)
            (p/"validation.js").write_bytes((ROOT/"validation.js").read_bytes())
            board["jobs"].append(board["jobs"][0])
            (p/"jobs.json").write_text(json.dumps(board))
            with self.assertRaises(subprocess.CalledProcessError):
                validate(p,set())


if __name__ == "__main__":
    unittest.main()
