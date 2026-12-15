import sys
import tempfile
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
from orchestrate import execute
from engine import fingerprint

class IntegrationTests(unittest.TestCase):
    def test_resume_review_and_revision(self):
        url="https://example.org/calendar"
        row={"school":"A","year":"2026-27","date":"2026-12-21","event":"Half day"}
        manifest=[{"url":url,"scope":[["A","2026-27"]]}]
        calls=[]
        def fetch(u):
            calls.append(u)
            return b"calendar"
        with tempfile.TemporaryDirectory() as d:
            args=(Path(d)/"state.json",Path(d)/"archive","week1","2026-12-14",fetch)
            first=execute(manifest,[row],{},*args)
            self.assertFalse(first["complete"])
            self.assertEqual(first["findings"],[])
            evidence={url:{"fingerprint":fingerprint(b"calendar"),"complete":True,"all_pages_reviewed":True,"rows":[dict(row,event="No school")]}}
            second=execute(manifest,[row],evidence,*args)
            self.assertTrue(second["complete"])
            self.assertEqual(len(second["findings"]),1)
            self.assertEqual(len(calls),1)
            args2=(args[0],args[1],"week2",args[3],lambda _:b"revised")
            third=execute(manifest,[row],evidence,*args2)
            self.assertFalse(third["complete"])
            self.assertEqual(third["coverage"][0]["status"],"incomplete")
