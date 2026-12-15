import sys
import tempfile
import unittest
from pathlib import Path
import fitz
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
from engine import fingerprint, run

class RevisionTests(unittest.TestCase):
    def test_visual_change(self):
        def pdf(color):
            with fitz.open() as doc:
                page=doc.new_page()
                page.draw_rect(fitz.Rect(10,10,80,80),fill=color)
                return doc.tobytes()
        self.assertNotEqual(fingerprint(pdf((1,0,0)))["page_hashes"],fingerprint(pdf((0,1,0)))["page_hashes"])
    def test_same_url_new_week(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/"state.json"
            u="https://example.org"
            a=run([u],p,d,"week1",lambda _:b"a")
            b=run([u],p,d,"week2",lambda _:b"b")
            self.assertNotEqual(a["sources"][u]["observed"],b["sources"][u]["observed"])
