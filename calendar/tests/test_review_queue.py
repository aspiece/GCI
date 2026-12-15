import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
from review_queue import review_queue

class QueueTests(unittest.TestCase):
    def test_recovery_revision_and_audit(self):
        manifest=[{"url":u,"scope":[["A","2026-27"]]} for u in ("a","b","c","d")]
        manifest[3]["audit_due"]=True
        state={"sources":{"a":{"retrieval":"failed"},"b":{"retrieval":"retrieved","observed":"new","verified_baseline":"old"},"c":{"retrieval":"retrieved","observed":"same","verified_baseline":"same"},"d":{"retrieval":"retrieved","observed":"same","verified_baseline":"same"}}}
        self.assertEqual([(r["url"],r["action"]) for r in review_queue(manifest,state)],[("a","recover_source"),("b","review_evidence"),("d","review_evidence")])
