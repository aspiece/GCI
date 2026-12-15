import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
from compare import compare

class CompareTests(unittest.TestCase):
    def test_incomplete_never_proposes_deletion(self):
        self.assertEqual(compare([],[],set())["status"],"incomplete")
    def test_scope_and_change(self):
        a={"school":"A","year":"2026-27","date":"2026-12-21","event":"Half day"}
        b=dict(a,event="No school")
        c=dict(a,school="B")
        result=compare([a,c],[b],{("A","2026-27")},True)
        self.assertEqual(len(result["proposals"]),1)
        self.assertEqual(result["proposals"][0]["new"],"No school")
