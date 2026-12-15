"""Isolated connector-backed fresh check and no-network replay, never a publisher."""
from volatile import mark
from alerts import collect, grouped
import argparse
import json
import os
import tempfile
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime
from pathlib import Path
from urllib.parse import urlparse
from zoneinfo import ZoneInfo

from bundle import restore
from cycle import cycle, prepare, read
from engine import check, digest, retrieve, save
from history import latest


def prefetch(urls, state, root, fetch, day, workers=6):
    """Parallel reads with one serialized checkpoint writer. Resume this trial only."""
    path = root / "state.json"
    completed = set(state["completed"])
    todo = [url for url in dict.fromkeys(urls) if url not in completed]
    with ThreadPoolExecutor(max_workers=workers) as pool:
        pending = {pool.submit(check, url, state["sources"].get(url, {}),
                               root / "archive", fetch): url for url in todo}
        for result in as_completed(pending):
            url = pending[result]
            state["sources"][url] = result.result()
            state["completed"].append(url)
            save(path, state)
    return len(todo)


def offline(url):
    raise RuntimeError("Unexpected network request during replay")


def trial(root, day, fetch=retrieve, shadow_parent=None):
    inputs = read(root / "inputs.json")
    pointer = latest(inputs["history"])
    if not pointer or not pointer.get("bundle_sha256"):
        raise ValueError("A verified prior checkpoint is required")
    # A separately pinned private bundle leaves the live history intact.
    if shadow_parent is not None:
        if len(shadow_parent) != 64 or any(c not in "0123456789abcdef" for c in shadow_parent):
            raise ValueError("Invalid shadow parent SHA-256")
        pointer = {"bundle_sha256": shadow_parent}
    marker = root / "trial.json"
    origin = {"day": day.isoformat(), "parent": pointer["bundle_sha256"],
              "inputs": digest((root / "inputs.json").read_bytes())}
    if marker.exists():
        if read(marker) != origin:
            raise ValueError("Use a new trial directory for different inputs")
    else:
        if (root / "state.json").exists():
            raise ValueError("Use a fresh private directory")
        restore(root, pointer)
        state = read(root / "state.json")
        state.update(run_id=day.isoformat(), completed=[])
        save(root / "state.json", state)
        save(marker, origin)
    state = read(root / "state.json")
    summary, _, manifest = prepare(inputs, day, read(root / "routes.json", {}))
    urls = [m["url"] for m in manifest]
    if not urls or summary["unresolved"]:
        raise ValueError("Empty or unmapped roster")

    def fresh(url):
        if urlparse(url).hostname in ("drive.google.com", "docs.google.com"):
            return (root / "exports" / digest(url.encode())).read_bytes()
        return fetch(url)

    count = prefetch(urls, state, root, fresh, day)
    prior = read(root / "resume.json")["state.json"]
    mark(state, root / "archive", prior)
    if count or "closure_notices" not in state:
        state["closure_notices"] = grouped(collect(state, root / "archive", fetch))
    save(root / "state.json",state)
    report = cycle(inputs, root, day, offline)
    first = read(root / "checkpoint.json")
    replay = Path(tempfile.mkdtemp(dir=root, prefix="replay-"))
    (replay / "resume.json").write_bytes((root / "resume.json").read_bytes())
    restore(replay, first)
    calls = []

    def reject(url):
        calls.append(url)
        return offline(url)

    cycle(inputs, replay, day, reject)
    files = ("state.json", "report.json", "resume.json")
    if calls or any((root / name).read_bytes() != (replay / name).read_bytes() for name in files):
        raise RuntimeError("Recovery check failed")
    result = {"fresh": count, "routes": len(urls), "primary": len(report["outcomes"]),
              "failed": len(report["failed"]), "pending_scope": len(report["pending_scope"]),
              "new": len(report["findings"]), "held": len(report["held"]),
              "recheck": len(report["recheck"]), "recovery": "verified",
              "parent": origin["parent"], **first}
    save(root / "result.json", result)
    return result


if __name__ == "__main__":
    os.umask(0o077)
    parser = argparse.ArgumentParser()
    parser.add_argument("directory", type=Path)
    parser.add_argument("--shadow-parent", help="SHA-256 of the private shadow checkpoint")
    args = parser.parse_args()
    print(json.dumps(trial(args.directory, datetime.now(ZoneInfo("America/Detroit")).date(), shadow_parent=args.shadow_parent)))
