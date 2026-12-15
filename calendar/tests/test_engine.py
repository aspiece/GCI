import sys
import tempfile
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
from engine import check, run, fingerprint

class EngineTests(unittest.TestCase):
    def test_failure_preserves_baseline(self):
        def fail(url): raise OSError("offline")
        with tempfile.TemporaryDirectory() as d:
            result=check("https://example.org",{"verified":{"sha256":"old"}},d,fail)
            self.assertEqual(result["verified"]["sha256"],"old")
            self.assertEqual(result["comparison"],"incomplete")
    def test_resume_and_dedup(self):
        calls=[]
        def fetch(url):
            calls.append(url)
            return b"calendar"
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/"state.json"
            run(["https://example.org"]*2,p,d,"week1",fetch)
            result=run(["https://example.org"],p,d,"week1",fetch)
            self.assertEqual(len(calls),1)
            self.assertEqual(result["sources"]["https://example.org"]["comparison"],"pending")
    def test_changed_bytes(self):
        self.assertNotEqual(fingerprint(b"a"),fingerprint(b"b"))
if __name__=="__main__": unittest.main()
