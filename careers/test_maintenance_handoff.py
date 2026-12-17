"""Regression tests for read-only collector snapshots and maintenance recovery.

No production GitHub writes or public job verifications are performed here.
"""
import datetime as dt
import hashlib
import json
from pathlib import Path
import tempfile
import unittest

from maintenance import ROOT, ZONE, audit, digest, load, plan, stage


class SnapshotAndCheckpointTests(unittest.TestCase):
    def test_snapshot_matches_checked_out_inputs_when_packaged(self):
        snapshot = ROOT.parent / "evidence" / "snapshot"
        if not snapshot.exists():
            self.skipTest("Collector snapshot is not present in this test environment")
        expected = (
            "careers/jobs.json", "careers/source-review.json",
            "careers/maintenance-checkpoint.json", "careers/validation.js",
            "careers/maintenance.py", "careers/collect.py",
            "careers/OPERATING-POLICY.md",
            "skills/genesee-careers-maintenance/SKILL.md",
        )
        manifest = snapshot / "SHA256SUMS"
        self.assertTrue(manifest.is_file())
        checksums = {}
        for line in manifest.read_text().splitlines():
            sha, relative_path = line.split(maxsplit=1)
            relative_path = relative_path.lstrip("*")
            checksums[relative_path] = sha
        self.assertEqual(set(checksums), set(expected))
        for relative_path in expected:
            original = ROOT.parent / relative_path
            packaged = snapshot / relative_path
            self.assertEqual(original.read_bytes(), packaged.read_bytes(), relative_path)
            self.assertEqual(hashlib.sha256(packaged.read_bytes()).hexdigest(),
                             checksums[relative_path], relative_path)
        self.assertEqual(load(ROOT), load(snapshot / "careers"))

    def test_staged_decision_recovers_without_repeating_or_publishing(self):
        today = dt.datetime.now(ZONE).date()
        board, roster, _ = load(ROOT)
        self.assertTrue(board["jobs"])
        job = board["jobs"][0]
        decisions = {
            "date": today.isoformat(), "baseCommit": "a" * 40,
            "baseline": digest(board), "roster": digest(roster),
            "summary": {}, "jobs": {}, "sources": {},
        }
        decisions["jobs"][job["id"]] = {
            "before": digest(job),
            "observedAt": dt.datetime.now(ZONE).isoformat(),
            "outcome": "pending",
            "reason": "Synthetic recovery regression only; no actual review",
            "evidenceUrl": job["url"],
            "followUp": "Test placeholder, not publication evidence",
        }
        with tempfile.TemporaryDirectory() as temp:
            first = Path(temp) / "first"
            resumed = Path(temp) / "resumed"
            remaining_first = stage(ROOT, first, decisions, today)
            journal = json.loads((first / "maintenance-checkpoint.json").read_text())
            restored_decisions = json.loads(json.dumps(journal["decisions"]))
            remaining_after_restart = stage(ROOT, resumed, restored_decisions, today)
            resumed_journal = json.loads((resumed / "maintenance-checkpoint.json").read_text())
            self.assertEqual(remaining_first, remaining_after_restart)
            self.assertEqual(journal["decisions"], resumed_journal["decisions"])
            self.assertIn(job["id"], resumed_journal["maintenance"]["outcomes"])
            self.assertNotIn(job["id"], remaining_after_restart["vacancies"])
            self.assertEqual(len(remaining_after_restart["vacancies"]), len(board["jobs"]) - 1)
            with self.assertRaisesRegex(ValueError, "incomplete review"):
                audit(ROOT, resumed, today)
            stale = json.loads(json.dumps(decisions))
            stale["baseline"] = "0" * 64
            with self.assertRaisesRegex(ValueError, "stale board"):
                stage(ROOT, Path(temp) / "stale", stale, today)



    def test_public_readback_retries_mismatch_and_rejects_persistent_mismatch(self):
        import io
        from unittest.mock import patch
        from maintenance import PUBLIC, readback
        board = {"jobs": [{"id": "synthetic"}]}
        def response(payload):
            stream = io.BytesIO(json.dumps(payload).encode())
            stream.url = PUBLIC + "?maintenance=test"
            return stream
        with patch("maintenance.urllib.request.urlopen",
                   side_effect=[response({"jobs": []}), response(board)]) as fetch, patch("maintenance.time.sleep"):
            result = readback(board)
            self.assertEqual(result["publicDigest"], digest(board))
            self.assertEqual(fetch.call_count, 2)
        with patch("maintenance.urllib.request.urlopen",
                   side_effect=lambda *a, **k: response({"jobs": []})) as fetch, patch("maintenance.time.sleep"):
            with self.assertRaisesRegex(ValueError, "public feed mismatch"):
                readback(board)
            self.assertEqual(fetch.call_count, 8)

    def test_full_synthetic_cycle_and_live_conflict(self):
        import shutil
        from maintenance import manifest, required_discovery_routes
        today = dt.datetime.now(ZONE).date()
        board, roster, prior = load(ROOT)
        observed = dt.datetime.now(ZONE).isoformat()
        assigned = plan(board, roster, prior, today)["assigned"]
        decisions = dict(date=str(today), baseCommit="a"*40, baseline=digest(board),
                         roster=digest(roster), summary={}, jobs={}, sources={})
        for job in board["jobs"]:
            decisions["jobs"][job["id"]] = dict(before=digest(job), observedAt=observed,
                outcome="pending", reason="Synthetic test only", evidenceUrl=job["url"],
                followUp="Synthetic test only")
        for source in roster["sources"]:
            name = source["name"]
            if name in assigned:
                decisions["sources"][name] = dict(before=digest(source), observedAt=observed,
                    outcome="blocked", notes="Synthetic test only",
                    routes={route: dict(target="Synthetic test only", outcome="blocked")
                            for route in required_discovery_routes(source)})
        if today.weekday() == 6:
            decisions["sundayResearch"] = {"notes": "Synthetic test only"}
        with tempfile.TemporaryDirectory() as temp:
            proposed, live = Path(temp)/"proposed", Path(temp)/"live"
            live.mkdir()
            for name in ("jobs.json","source-review.json","maintenance-checkpoint.json","validation.js"):
                shutil.copyfile(ROOT/name, live/name)
            remaining = stage(ROOT, proposed, decisions, today)
            self.assertFalse(remaining["vacancies"])
            self.assertFalse(remaining["sources"])
            result = manifest(ROOT, proposed, live, today)
            self.assertEqual(result["report"]["reviewed"], len(board["jobs"]))
            self.assertEqual(result["report"]["sources"], len(assigned))
            self.assertEqual(result["report"]["added"], 0)
            self.assertEqual(result["report"]["removed"], 0)
            self.assertEqual({entry["path"] for entry in result["tree_elements"]},
                             {"careers/jobs.json","careers/source-review.json","careers/maintenance-checkpoint.json"})
            with (live/"jobs.json").open("a") as stream:
                stream.write(" ")
            with self.assertRaisesRegex(ValueError, "live conflict"):
                manifest(ROOT, proposed, live, today)



    def test_school_discovery_routes(self):
        from maintenance import required_discovery_routes
        _, roster, _ = load(ROOT)
        schools = {"GISD/GECS", "GISD Red Rover", "GECS Red Rover",
                   "GISD official hiring hub", "GISD school directory",
                   "Mid-Michigan Area Public Schools Consortium",
                   "Genesee County public school academies",
                   "Shiawassee County Employment Consortium",
                   "Oakland Human Resources Consortium", "Livingston ESA",
                   "Livingston ESA Application Consortium", "Shiawassee RESD",
                   "Lapeer County ISD", "Oakland Schools ISD"}
        schools.update(s["name"] for s in roster["sources"]
                       if s["name"].endswith((" Schools", " School District")))
        for source in roster["sources"]:
            with self.subTest(source=source["name"]):
                expected = ("official",) if source["name"] in schools else (
                    "official", "indeed", "linkedin", "web")
                self.assertEqual(required_discovery_routes(source), expected)
        self.assertEqual(required_discovery_routes({"name": "Future Community Schools"}), ("official",))
        self.assertEqual(required_discovery_routes({"name": "Future Manufacturing"}), ("official", "indeed", "linkedin", "web"))


if __name__ == "__main__":
    unittest.main()
