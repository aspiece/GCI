"""Local evidence collection; never writes production calendar data."""
import hashlib
import json
import os
import tempfile
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urlparse

def digest(data):
    return hashlib.sha256(data).hexdigest()

def fingerprint(data):
    result = {"sha256": digest(data), "page_hashes": None}
    if data.startswith(b"%PDF-"):
        import fitz
        with fitz.open(stream=data, filetype="pdf") as doc:
            result["page_hashes"] = [digest(p.get_pixmap(matrix=fitz.Matrix(2,2), alpha=False).samples) for p in doc]
    return result

def save(path, state):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(mode="w", dir=path.parent, delete=False) as f:
        json.dump(state, f, indent=2)
        f.flush()
        os.fsync(f.fileno())
    os.replace(f.name, path)

def retrieve(url):
    if urlparse(url).scheme != "https":
        raise ValueError("HTTPS required")
    with urlopen(Request(url, headers={"User-Agent":"GeneseeCalendarWatch/1.0"}), timeout=30) as r:
        data = r.read(50_000_001)
        if len(data)>50_000_000 or not data:
            raise ValueError("Invalid document size")
        return data

def check(url, previous, archive, fetch=retrieve):
    state = dict(previous)
    state["last_check"] = datetime.now(timezone.utc).isoformat()
    try:
        data = fetch(url)
        if not data or len(data)>50_000_000:
            raise ValueError("Invalid document size")
        head = data[:4096].lstrip().lower()
        if b"<html" in head and (b"/sgcaptcha/" in head or b"g-recaptcha" in head and b"http-equiv=" in head):
            raise ValueError("Calendar request returned a CAPTCHA")
        if (urlparse(url).path.lower().endswith(".pdf")
                or (previous.get("observed") or {}).get("page_hashes")) and not data.startswith(b"%PDF-"):
            raise ValueError("Expected a calendar PDF")
        state.pop("error", None)
        fp = fingerprint(data)
        archive = Path(archive)
        archive.mkdir(parents=True, exist_ok=True)
        target = archive / fp["sha256"]
        if not target.exists() or digest(target.read_bytes()) != fp["sha256"]:
            with tempfile.NamedTemporaryFile(dir=archive, delete=False) as f:
                f.write(data)
            os.replace(f.name, target)
        state.update(observed=fp, retrieval="retrieved", missing_attempts=0,
                     comparison="pending", original_url=url)
    except Exception as exc:
        state.update(retrieval="failed", comparison="incomplete",
                     missing_attempts=previous.get("missing_attempts",0)+1,
                     error=str(exc))
    return state

def run(urls, checkpoint, archive, run_id, fetch=retrieve):
    path = Path(checkpoint)
    state = json.loads(path.read_text()) if path.exists() else {"sources":{}}
    if state.get("run_id") != run_id:
        state.update(run_id=run_id, completed=[])
    for url in dict.fromkeys(urls):
        if url in state["completed"]:
            continue
        state["sources"][url] = check(url,state["sources"].get(url,{}),archive,fetch)
        state["completed"].append(url)
        save(path,state)
    return state
