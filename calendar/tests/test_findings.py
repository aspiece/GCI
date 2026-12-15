import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
from findings import reconcile,digest,identity

class FindingsTests(unittest.TestCase):
    def setUp(self):
        self.p={"key":("A","2026-27","2026-12-21","all"),"old":"Half day","new":"No school"}
    def test_resolved(self):
        r=reconcile([self.p],{}, {self.p["key"]:"No school"})
        self.assertEqual(r[identity(self.p)]["status"],"resolved")
        self.assertEqual(digest(r,"2026-12-14"),[])
    def test_suppress_repeat(self):
        r=reconcile([self.p],{}, {self.p["key"]:"Half day"})
        r[identity(self.p)]["notified"]=True
        r=reconcile([self.p],r,{self.p["key"]:"Half day"})
        self.assertEqual(digest(r,"2026-12-14"),[])
    def test_conflict(self):
        r=reconcile([self.p],{}, {self.p["key"]:"Early release"})
        self.assertEqual(r[identity(self.p)]["status"],"conflict")

    def test_reopened_change_requires_notification(self):
        ident = identity(self.p)
        prior = {ident: dict(self.p, status="resolved", notified=True)}
        result = reconcile([self.p], prior, {self.p["key"]: "Half day"})
        self.assertEqual(len(digest(result, "2026-12-14")), 1)
