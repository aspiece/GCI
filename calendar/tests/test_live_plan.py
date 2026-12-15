import sys
import unittest
from datetime import date
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
from live_plan import plan,academic_years
from roster import HEADERS
class PlanTests(unittest.TestCase):
    def test_year_boundary(self):
        self.assertEqual(academic_years(date(2027,6,30)),["2026-27","2027-28"])
        self.assertEqual(academic_years(date(2027,7,1)),["2027-28","2028-29"])
    def test_live_shape(self):
        inputs={"roster":[HEADERS,["A",None,"https://example.org",None,None]],"master":[["Date","Event","School","school year"],["2026-12-01","No School","A","2026-27"],["2025-12-01","No School","Old A","2025-26"]],"history":{}}
        result=plan(inputs,date(2026,12,14))
        self.assertEqual(result["master_rows"],1)
        self.assertEqual(result["distinct_routes"],1)
        self.assertEqual(result["unresolved"],[])
