"""Resolve academic-year archive folders under the configured parent."""
import re

def resolve_folder(drive,parent,year,create=False):
    if not re.fullmatch(r"20\d{2}-\d{2}",year) or not parent:
        raise ValueError("Invalid year or parent")
    name=year+" Source Documents"
    q=f"'{parent}' in parents and trashed = false and mimeType = 'application/vnd.google-apps.folder' and name = '{name}'"
    found=[]
    token=None
    while True:
        result=drive.files().list(q=q,fields="nextPageToken,files(id,name)",pageToken=token,supportsAllDrives=True,includeItemsFromAllDrives=True).execute()
        found.extend(result.get("files",[]))
        token=result.get("nextPageToken")
        if not token: break
    if len(found)>1: raise RuntimeError("Ambiguous archive folder")
    if found: return found[0]["id"]
    if not create: return None
    return drive.files().create(body={"name":name,"parents":[parent],"mimeType":"application/vnd.google-apps.folder"},fields="id",supportsAllDrives=True).execute()["id"]
