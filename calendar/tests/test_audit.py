import sys
import unittest
from datetime import date
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
from audit import select_audits,rediscovery_due
class AuditTests(unittest.TestCase):
    def test_priority_and_limit(self):
        sources=[{"url":"a"},{"url":"b","high_risk":True},{"url":"c","high_risk":True},{"url":"d","last_full_audit":"2026-12-01"}]
        self.assertEqual([s["url"] for s in select_audits(sources)],["b","c"])
    def test_monthly_retry(self):
        self.assertFalse(rediscovery_due({"missing_attempts":1},date(2026,12,14)))
        self.assertTrue(rediscovery_due({"missing_attempts":2},date(2026,12,14)))
        self.assertFalse(rediscovery_due({"missing_attempts":3,"last_broad_search":"2026-12-01"},date(2026,12,14)))
