import sys, tempfile, unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from engine import check
class BlockedCalendar(unittest.TestCase):
    def test_challenge(self):
        with tempfile.TemporaryDirectory() as root:
            result=check('https://example.org/',{},root,lambda _:b'<html><meta http-equiv="refresh" content="0;/.well-known/sgcaptcha/"></html>')
            self.assertEqual(result['retrieval'],'failed')
            self.assertFalse(list(Path(root).iterdir()))
    def test_wrong_pdf_type(self):
        with tempfile.TemporaryDirectory() as root:
            for url in ['https://example.org/file.pdf?download=1','https://example.org/link']:
                fp={'sha256':'old','page_hashes':['prior']}
                previous={'observed':fp,'verified_baseline':fp}
                result=check(url,previous,root,lambda _:b'<html>Access blocked</html>')
                self.assertEqual(result['retrieval'],'failed')
                self.assertEqual(result['verified_baseline'],fp)
                self.assertEqual(result['observed'],fp)
