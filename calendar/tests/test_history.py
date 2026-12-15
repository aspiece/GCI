import sys
import unittest
from pathlib import Path
from unittest.mock import MagicMock
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
from history import latest,persist,PREFIX

def doc(value=None):
    return {"revisionId":"r1","body":{"content":[{"paragraph":{"elements":[{"textRun":{"content":PREFIX+value+"\n" if value else "History\n"}}]}}]}}

class HistoryTests(unittest.TestCase):
    def test_duplicate(self):
        api=MagicMock()
        api.documents().get().execute.return_value=doc('{"run":1}')
        self.assertFalse(persist(api,{"run":1}))
        api.documents().batchUpdate.assert_not_called()
    def test_readback(self):
        api=MagicMock()
        api.documents().get().execute.side_effect=[doc(),doc('{"run":1}')]
        self.assertTrue(persist(api,{"run":1}))
        self.assertEqual(api.documents().batchUpdate.call_args.kwargs["body"]["writeControl"]["requiredRevisionId"],"r1")
