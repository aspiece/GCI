import json
import sys
import tempfile
import unittest
from datetime import date
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from bundle import pack
from engine import save
from history import PREFIX
from roster import HEADERS
from shadow import trial


class ShadowTests(unittest.TestCase):
    def test_same_day_forces_fresh_once_and_recovers(self):
        day = date(2026,12,15)
        url = "https://school.example/calendar"
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            old = root / "parent"
            save(old / "state.json", dict(run_id=str(day), sources={url:{}}, completed=[url]))
            pointer = {"bundle_sha256": pack(old)}
            (root / "resume.json").write_bytes((old / "resume.json").read_bytes())
            inputs = dict(roster=[HEADERS, ["A", "", url, "", ""]],
                          master=[["Date", "Event", "School", "school year"],
                                  ["2026-12-22", "No School", "A", "2026-27"]],
                          history={"body":{"content":[{"paragraph":{"elements":[
                              {"textRun":{"content":PREFIX + json.dumps(pointer)}}]}}]}})
            save(root / "inputs.json", inputs)
            first = trial(root, day, lambda _: b"new")
            self.assertEqual(first["fresh"], 1)
            self.assertEqual(first["failed"], 0)
            self.assertEqual(trial(root, day, lambda _: self.fail())["fresh"], 0)
            with self.assertRaises(ValueError):
                trial(root, date(2026,12,16))

    def test_private_parent_independent_of_history(self):
        day=date(2026,12,21)
        url='https://school.example/calendar'
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            old=root/'parent'
            save(old/'state.json',dict(run_id='2026-12-15',sources={url:{}},completed=[url]))
            sha=pack(old)
            (root/'resume.json').write_bytes((old/'resume.json').read_bytes())
            pointer={'bundle_sha256':'0'*64}
            inputs=dict(roster=[HEADERS,['A','',url,'','']],
                        master=[['Date','Event','School','school year'],
                                ['2026-12-22','No School','A','2026-27']],
                        history={'body':{'content':[{'paragraph':{'elements':[
                            {'textRun':{'content':PREFIX+json.dumps(pointer)}}]}}]}})
            save(root/'inputs.json',inputs)
            original=(root/'inputs.json').read_bytes()
            with self.assertRaises(ValueError):
                trial(root,day,lambda _:self.fail(),shadow_parent='1'*64)
            result=trial(root,day,lambda _:b'fresh',shadow_parent=sha)
            self.assertEqual(result['parent'],sha)
            self.assertEqual(result['recovery'],'verified')
            self.assertEqual((root/'inputs.json').read_bytes(),original)
