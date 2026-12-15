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

class ExceptionTests(unittest.TestCase):
    def setUp(self):
        self.pair = ('A','2026-27')
        self.fp = dict(sha256='a',page_hashes=['b'])
        self.note = dict(fingerprint=self.fp, reviewed='2026-12-15', all_pages=True,
                         legend=True, issues=[dict(scope=self.pair,reason='Conflicting hours')])
        self.record = dict(retrieval='retrieved', observed=self.fp, exception_review=self.note)
    def check_note(self):
        from audit import exception_audits
        return exception_audits(dict(audits=['u'],sources={'u':self.record}),
                                [dict(url='u',scope=[self.pair])],{self.pair},date(2026,12,21))
    def test_scoped_review(self):
        self.assertEqual(len(self.check_note()),1)
        self.assertNotIn('verified_baseline',self.record)
    def test_changed(self):
        self.record['observed'] = dict(sha256='new',page_hashes=['b'])
        self.assertFalse(self.check_note())
    def test_failed(self):
        self.record['retrieval']='failed'
        self.assertFalse(self.check_note())
    def test_expired(self):
        self.note['reviewed']='2026-12-13'
        self.assertFalse(self.check_note())
    def test_scope(self):
        self.note['issues'][0]['scope']=('B','2026-27')
        self.assertFalse(self.check_note())
