"""Append compact operational checkpoints to the existing history only."""
import json
from google_io import HISTORY_ID

PREFIX = "CALENDAR_CHECKPOINT_V1 "

def paragraphs(document):
    for element in document.get("body",{}).get("content",[]):
        yield "".join(x.get("textRun",{}).get("content","") for x in element.get("paragraph",{}).get("elements",[]))

def latest(document):
    for line in reversed(list(paragraphs(document))):
        if line.startswith(PREFIX):
            return json.loads(line[len(PREFIX):])
    return None

def persist(docs, checkpoint, expected=...):
    document=docs.documents().get(documentId=HISTORY_ID).execute()
    if latest(document)==checkpoint:
        return False
    if expected is not ... and latest(document) != expected:
        raise RuntimeError("History changed before write")
    revision=document.get("revisionId")
    if not revision:
        raise RuntimeError("Missing revision guard")
    text=PREFIX+json.dumps(checkpoint,sort_keys=True,separators=(",",":"))+"\n"
    docs.documents().batchUpdate(documentId=HISTORY_ID,body={
        "writeControl":{"requiredRevisionId":revision},
        "requests":[{"insertText":{"endOfSegmentLocation":{},"text":"\n"+text}}]
    }).execute()
    confirmed=docs.documents().get(documentId=HISTORY_ID).execute()
    if latest(confirmed)!=checkpoint:
        raise RuntimeError("Checkpoint readback failed")
    return True
