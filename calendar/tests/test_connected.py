import json
import sys
import tempfile
import unittest
from datetime import date
from pathlib import Path
from unittest.mock import MagicMock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import connected
from discovery import candidates
from history import persist, PREFIX
from roster import HEADERS


def history(pointer):
    text = PREFIX + json.dumps(pointer) if pointer else "History"
    return {"revisionId": "r", "body": {"content": [{"paragraph": {
        "elements": [{"textRun": {"content": text}}]}}]}}


class ConnectedTests(unittest.TestCase):
    def test_discovery(self):
        body = b'''<html><a href="/2026-27-Calendar.pdf">Calendar</a>
          <a href="https://district.test/2026-27-Calendar.pdf">Copy</a>
          <a href="/2025-2026-Calendar.pdf">Old</a>
          <a href="http://old.test/calendar2026.pdf">Insecure</a>
          "https://cdn.test/Calendar2027.pdf?disposition=inline"</html>'''
        self.assertEqual(candidates("https://district.test/", body, ["2026-27", "2027-28"]),
                         ["https://cdn.test/Calendar2027.pdf?disposition=inline",
                          "https://district.test/2026-27-Calendar.pdf"])

    def test_history_concurrent_change(self):
        docs = MagicMock()
        docs.documents().get().execute.return_value = history({"run": "changed"})
        with self.assertRaises(RuntimeError):
            persist(docs, {"run": "new"}, expected={"run": "original"})
        docs.documents().batchUpdate.assert_not_called()

    def test_bad_readback(self):
        with patch.object(connected, "archive_document", return_value="id"), \
             patch.object(connected, "download", return_value=b"bad"):
            with self.assertRaises(RuntimeError):
                connected.verified_upload(None, "folder", b"test", "url", "application/json")

    def test_wrong_project(self):
        drive = MagicMock()
        drive.files().get().execute.return_value = {"parents": ["wrong"]}
        with self.assertRaises(RuntimeError):
            connected.sync(None, None, {}, drive, None, "project")
        drive.files().create.assert_not_called()

    def test_authenticated_copy(self):
        drive = MagicMock()
        drive.files().export_media().execute.return_value = b"text"
        self.assertEqual(connected.fetch_source(drive, "https://docs.google.com/document/d/abc/edit"), b"text")
        drive.files().export_media.assert_called_with(fileId="abc", mimeType="text/plain")

    def test_fresh_directory_recovery(self):
        docs, drive = MagicMock(), MagicMock()
        drive.files().get().execute.return_value = {"parents": ["project"]}
        source = "https://district.example/"
        inputs = {"roster": [HEADERS, ["School", "", source, "", ""]],
                  "master": [["Date", "Event", "School", "school year"],
                             ["2026-12-22", "No School", "School", "2026-27"]],
                  "history": history(None)}
        docs.documents().get().execute.return_value = inputs["history"]
        with tempfile.TemporaryDirectory() as a, tempfile.TemporaryDirectory() as b, \
             patch.object(connected, "retrieve", return_value=b"evidence") as fetch, \
             patch.object(connected, "verified_upload", return_value="checkpoint") as upload, \
             patch.object(connected, "persist") as put:
            day = date(2026, 12, 15)
            first = connected.sync(Path(a), day, inputs, drive, docs, "project")
            pointer = put.call_args.args[1]
            drive.files().get_media().execute.return_value = upload.call_args.args[2]
            inputs["history"] = history(pointer)
            docs.documents().get().execute.return_value = inputs["history"]
            second = connected.sync(Path(b), day, inputs, drive, docs, "project")
            self.assertEqual(first["outcomes"], second["outcomes"])
            fetch.assert_called_once()
            put.assert_called_once()
