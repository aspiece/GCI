import sys
import unittest
from pathlib import Path
from unittest.mock import MagicMock
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
from folders import resolve_folder

class FolderTests(unittest.TestCase):
    def test_existing(self):
        d=MagicMock()
        d.files().list().execute.return_value={"files":[{"id":"existing"}]}
        self.assertEqual(resolve_folder(d,"parent","2026-27"),"existing")
        d.files().create.assert_not_called()
    def test_missing_read_only(self):
        d=MagicMock()
        d.files().list().execute.return_value={"files":[]}
        self.assertIsNone(resolve_folder(d,"parent","2027-28"))
        d.files().create.assert_not_called()
    def test_duplicate(self):
        d=MagicMock()
        d.files().list().execute.return_value={"files":[{"id":"a"},{"id":"b"}]}
        with self.assertRaises(RuntimeError): resolve_folder(d,"parent","2026-27")
