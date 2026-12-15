import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
from roster import map_roster, HEADERS

class RosterTests(unittest.TestCase):
    def test_shared_source_and_unmapped_name(self):
        url="https://docs.google.com/document/d/example"
        rows=[HEADERS,["A",None,url,"exception","Collected"],["B",None,url,None,"Collected"]]
        result=map_roster(rows,{"A"})
        self.assertEqual(len(result["sources"]),1)
        self.assertEqual(len(result["sources"][url]),2)
        self.assertTrue(result["sources"][url][0]["requires_original_verification"])
        self.assertIsNone(result["sources"][url][1]["master_school"])
        self.assertEqual(len(result["unresolved"]),1)
    def test_explicit_alias(self):
        result=map_roster([HEADERS,["A",None,"https://example.org",None,None]],{"District A"},{"A":"District A"})
        self.assertEqual(result["unresolved"],[])
