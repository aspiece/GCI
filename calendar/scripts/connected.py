"""One shadow cycle with explicit Google identity and durable recovery.

Keep spreadsheet access read-only. Only write operational files and the
existing history. No scheduling, publication or approval application.
"""
import argparse
import os
from datetime import datetime
from pathlib import Path
from urllib.parse import urlparse
from zoneinfo import ZoneInfo

from archive import archive_document
from bundle import restore
from cycle import cycle, read
from engine import digest, retrieve, save
from folders import resolve_folder
from google_io import HISTORY_ID, load_inputs
from history import latest, persist



def services():
    import google.auth
    from googleapiclient.discovery import build
    path = os.environ.get("GOOGLE_APPLICATION_CREDENTIALS")
    if not path:
        raise RuntimeError("Supply an explicit credential configuration")
    config = read(Path(path))
    if not config or config.get("type") not in {"service_account", "authorized_user", "external_account"}:
        raise ValueError("Unsupported credential configuration")
    if config.get("type") == "external_account" and "file" not in config.get("credential_source", {}):
        raise ValueError("Use file-sourced federation only")
    # Drive access is required for historical originals created by other users.
    # Require a dedicated identity with viewer-only access to the master.
    credentials, _ = google.auth.load_credentials_from_file(path, scopes=[
        "https://www.googleapis.com/auth/spreadsheets.readonly",
        "https://www.googleapis.com/auth/drive",
        "https://www.googleapis.com/auth/documents"])
    def client(name, version):
        return build(name, version, credentials=credentials, cache_discovery=False)
    return credentials, client("drive", "v3"), client("docs", "v1")


def download(drive, file_id):
    return drive.files().get_media(fileId=file_id, supportsAllDrives=True).execute()


def fetch_source(drive, url):
    parsed = urlparse(url)
    if parsed.hostname not in ("drive.google.com", "docs.google.com"):
        return retrieve(url)
    parts = parsed.path.split("/")
    file_id = parts[parts.index("d") + 1]
    if parsed.path.startswith("/document/d/"):
        return drive.files().export_media(fileId=file_id, mimeType="text/plain").execute()
    return download(drive, file_id)


def verified_upload(drive, parent, data, url, mime):
    file_id = archive_document(drive, parent, data, url, mime)
    if digest(download(drive, file_id)) != digest(data):
        raise RuntimeError("Drive verification failed")
    return file_id


def sync(root, day, inputs, drive, docs, parent):
    meta = drive.files().get(fileId=HISTORY_ID, fields="parents", supportsAllDrives=True).execute()
    if meta.get("parents") != [parent]:
        raise RuntimeError("Project folder does not match history parent")
    prior = latest(inputs["history"])
    marker = root / "origin.json"
    if marker.exists():
        if read(marker) != prior:
            raise RuntimeError("History advanced. Resume in a fresh directory")
    else:
        if (root / "state.json").exists():
            raise RuntimeError("Untracked local checkpoint")
        if prior:
            payload = download(drive, prior["file_id"])
            if digest(payload) != prior["bundle_sha256"]:
                raise RuntimeError("Damaged remote checkpoint")
            (root / "resume.json").write_bytes(payload)
            restore(root, prior)
        save(marker, prior)

    def fetch(url):
        return fetch_source(drive, url)

    result = cycle(inputs, root, day, fetch, retry=True)
    state = read(root / "state.json")
    index = read(root / "archive-index.json", {})
    years = read(root / "archive-years.json", {})
    for item in result["manifest"]:
        url = item["url"]
        record = state["sources"][url]
        if record["retrieval"] != "retrieved":
            continue
        sha = record["observed"]["sha256"]
        if sha in index or sha not in years:
            continue
        year = years[sha]
        if year not in {pair[1] for pair in item["scope"]}:
            raise ValueError("Archive year outside source scope")
        data = (root / "archive" / sha).read_bytes()
        if digest(data) != sha:
            raise ValueError("Local evidence changed")
        folder = resolve_folder(drive, parent, year, create=True)
        mime = "application/pdf" if data.startswith(b"%PDF") else "application/octet-stream"
        index[sha] = verified_upload(drive, folder, data, url, mime)
        save(root / "archive-index.json", index)
    result = cycle(inputs, root, day, fetch)
    pointer = read(root / "checkpoint.json")
    payload = (root / "resume.json").read_bytes()
    if prior and prior.get("bundle_sha256") == digest(payload):
        return result
    pointer["file_id"] = verified_upload(drive, parent, payload,
                                         "Calendar Watch " + day.isoformat(), "application/json")
    current = docs.documents().get(documentId=HISTORY_ID).execute()
    if latest(current) != prior:
        raise RuntimeError("History advanced during collection")
    persist(docs, pointer, expected=prior)
    save(marker, pointer)
    return result


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("directory", type=Path)
    parser.add_argument("--project-folder", required=True)
    args = parser.parse_args()
    os.umask(0o077)
    args.directory.mkdir(parents=True, exist_ok=True)
    credentials, drive, docs = services()
    result = sync(args.directory, datetime.now(ZoneInfo("America/Detroit")).date(),
                  load_inputs(credentials), drive, docs, args.project_folder)
    print(result["status"], len(result["pending_scope"]), "school/year pairs pending")
    return 0 if result["status"] == "compared" else 2


if __name__ == "__main__":
    raise SystemExit(main())
