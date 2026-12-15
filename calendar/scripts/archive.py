"""Archive exact source bytes in an explicitly configured Drive folder."""
import hashlib
import io
from googleapiclient.http import MediaIoBaseUpload

def archive_document(drive, folder_id, data, original_url, mime_type):
    if not folder_id or not original_url or not data:
        raise ValueError("Folder, URL and bytes required")
    sha=hashlib.sha256(data).hexdigest()
    query=f"'{folder_id}' in parents and trashed = false and appProperties has {{ key='calendarSha256' and value='{sha}' }}"
    matches=drive.files().list(q=query,fields="files(id,appProperties),nextPageToken",pageSize=100,supportsAllDrives=True,includeItemsFromAllDrives=True).execute()
    if matches.get("files"):
        return matches["files"][0]["id"]
    metadata={"name":sha+(".pdf" if mime_type=="application/pdf" else ".json" if mime_type=="application/json" else ".bin"),
              "parents":[folder_id],"description":original_url,
              "appProperties":{"calendarSha256":sha}}
    result=drive.files().create(body=metadata,media_body=MediaIoBaseUpload(io.BytesIO(data),mimetype=mime_type,resumable=False),fields="id",supportsAllDrives=True).execute()
    return result["id"]
