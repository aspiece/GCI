"""Google API adapter. No spreadsheet write methods are exposed."""
import os
import google.auth
from googleapiclient.discovery import build

SHEET_ID = "17NPFYooBJlMfn-xQi6KRg0c6GT2W8tiAsW48bn2nf94"
HISTORY_ID = "1IG_n8fbi56bNaGdzzLS__Ljt2npzTWQANLksD5mPR8g"
SCOPES = ["https://www.googleapis.com/auth/spreadsheets.readonly",
          "https://www.googleapis.com/auth/documents.readonly"]

def load_inputs(credentials=None):
    if credentials is None:
        path = os.environ.get("GOOGLE_APPLICATION_CREDENTIALS")
        if not path:
            raise RuntimeError("Supply an explicit Google credential file or use authenticated exports")
        credentials, _ = google.auth.load_credentials_from_file(path, scopes=SCOPES)
    sheets = build("sheets","v4",credentials=credentials,cache_discovery=False)
    docs = build("docs","v1",credentials=credentials,cache_discovery=False)
    response = sheets.spreadsheets().values().batchGet(
        spreadsheetId=SHEET_ID,
        ranges=["'School Calendar Sources'!A:Z","'School_Calendar_Master'!A:Z"],
        valueRenderOption="FORMATTED_VALUE").execute()
    ranges = response["valueRanges"]
    if len(ranges)!=2 or any(not r.get("values") for r in ranges):
        raise ValueError("Missing live roster or master data")
    history = docs.documents().get(documentId=HISTORY_ID).execute()
    return {"roster":ranges[0]["values"],"master":ranges[1]["values"],"history":history}
