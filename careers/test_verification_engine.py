import unittest, tempfile, pathlib, json, sys
from unittest.mock import patch
import verification_engine as engine

class EngineTests(unittest.TestCase):
    def test_resume(self):
        with tempfile.TemporaryDirectory() as d:
            jobs=pathlib.Path(d)/"jobs.json"
            journal=pathlib.Path(d)/"journal.json"
            jobs.write_text(json.dumps({"jobs":[{"id":str(i),"url":"https://example.com","title":"Technician"} for i in range(5)]}))
            args=["engine","--jobs",str(jobs),"--journal",str(journal)]
            with patch.object(engine,"retrieve",side_effect=lambda j: {"id":j["id"],"outcome":"pending_review"}) as fetch, patch.object(engine.time,"sleep"):
                with patch.object(sys,"argv",args+["--limit","2"]):
                    self.assertEqual(engine.main(),2)
                self.assertEqual(fetch.call_count,2)
                with patch.object(sys,"argv",args):
                    self.assertEqual(engine.main(),0)
                self.assertEqual(fetch.call_count,5)
                self.assertTrue(json.loads(journal.read_text())["retrievalComplete"])
    def test_classification(self):
        job={"title":"Network Technician"}
        for body,expected in [
            (b"<h1>Network Technician</h1><button>Apply now</button>","open_candidate"),
            (b"<p>Job is no longer available</p>","closure_candidate"),
            (b"<p>Verify you are human</p>","access_candidate"),
            (b"<p>Careers Apply now</p>","manual_review"),
            (b"<h1>Network Technician</h1><p>Apply now</p>","manual_review"),
            (b"<h1>Network Technician</h1><button disabled>Apply now</button>","manual_review"),
            (b"<h1>Network Technician</h1><a href=\"/apply\">Apply now</a>","open_candidate")]:
            self.assertEqual(engine.inspect(body,"text/html",job)["classification"],expected)
    def test_inventory_pdf_is_not_a_decision(self):
        job={"title":"Analyst","url":"https://example.org/openings"}
        listing=engine.inspect(b'<a href="/role.pdf">Analyst</a>',"text/html",job)
        self.assertEqual(listing["reviewLinks"],[["Analyst","https://example.org/role.pdf"]])
        with patch.object(engine.subprocess,"check_output",return_value=b"Apply until filled"):
            notice=engine.inspect(b"%PDF-1.4", "application/pdf",job)
        self.assertTrue(notice["inventoryRequired"])
        self.assertEqual(notice["classification"],"non_html_review")
        self.assertEqual(notice["textExcerpt"],"Apply until filled")

    def test_structured_metadata(self):
        body=b'<script type="application/ld+json">{"@graph":[{"@type":"JobPosting","title":"Network Technician","identifier":{"value":"123"},"validThrough":"2027-01-01"}]}</script>'
        result=engine.inspect(body,"text/html",{"title":"Network Technician"})
        self.assertEqual(result["structuredJobs"][0]["identifier"]["value"],"123")
        self.assertEqual(result["classification"],"manual_review")
        self.assertEqual(engine.structured_jobs('<script type="application/ld+json">invalid</script>'),[])
if __name__=="__main__": unittest.main()
