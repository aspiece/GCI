"""Run a shadow cycle against authenticated exports or explicit Google credentials."""
from volatile import matches
import argparse
import json
import os
from datetime import date, datetime
from pathlib import Path
from urllib.parse import urlparse
from zoneinfo import ZoneInfo

from bundle import pack, restore
from audit import exception_audits, rediscovery_due, select_audits
from discovery import new_links
from engine import digest, retrieve, run, save
from google_io import load_inputs
from live_plan import plan
from history import latest
from orchestrate import execute
from review_queue import review_queue
from roster import map_roster
from targeted import targeted_changes


def read(path, default=None):
    return json.loads(path.read_text()) if path.exists() else default


def prepare(inputs, today, routes):
    if not inputs["history"].get("body", {}).get("content"):
        raise ValueError("Missing run history")
    summary = plan(inputs, today)
    years = summary["years"]
    master = []
    seen = set()
    for row in inputs["master"][1:]:
        if len(row) < 4 or row[3] not in years:
            continue
        day, event, school, year = row[:4]
        key = (school, year, date.fromisoformat(day))
        if key in seen or not event or not school:
            raise ValueError("Duplicate or incomplete master row")
        seen.add(key)
        master.append(dict(school=school, year=year, date=day, event=event))
    if not master:
        raise ValueError("No in-scope master data")
    mapped = map_roster(inputs["roster"], {r["school"] for r in master})
    manifest = {}
    for url, schools in mapped["sources"].items():
        for s in schools:
            for link in [url, s["website"], *routes.get(url, [])]:
                if not link or urlparse(link).scheme != "https":
                    continue
                item = manifest.setdefault(link, dict(url=link, scope=[], primary=False))
                item["primary"] |= link == url
                for year in years:
                    pair = [s["school"], year]
                    if pair not in item["scope"]:
                        item["scope"].append(pair)
    return summary, master, list(manifest.values())


def eligible(item, review, record):
    scope = review.get("scope", [])
    if (not scope or any(pair not in item["scope"] for pair in scope)
            or urlparse(item["url"]).hostname in ("docs.google.com", "drive.google.com")
            or record.get("retrieval") != "retrieved"
            or not record.get("observed") or not matches(record, review.get("fingerprint"))
            or not all(review.get(k) is True for k in
                       ("official", "complete", "all_pages_reviewed", "legend", "exceptions"))
            or not review.get("rows")):
        return False
    if {tuple(pair) for pair in scope} != {(r["school"], r["year"]) for r in review["rows"]}:
        return False
    for row in review["rows"]:
        if [row["school"], row["year"]] not in scope or not row["event"]:
            raise ValueError("Evidence outside reviewed scope")
        date.fromisoformat(row["date"])
    return True


def cycle(inputs, root, today, fetch, retry=False):
    routes = read(root / "routes.json", {})
    summary, master, manifest = prepare(inputs, today, routes)
    if not manifest:
        raise ValueError("Empty roster")
    checkpoint = root / "state.json"
    archive = root / "archive"
    run_id = today.isoformat()
    previous = latest(inputs["history"])
    if not checkpoint.exists() and previous and previous.get("state_sha256"):
        restore(root, previous)
        routes = read(root / "routes.json", {})
        summary, master, manifest = prepare(inputs, today, routes)
    state = read(checkpoint, {"sources": {}})
    if retry and state.get("run_id") == run_id:
        state["completed"] = [u for u in state["completed"]
                              if state["sources"][u]["retrieval"] == "retrieved"]
        save(checkpoint, state)
    state = run([s["url"] for s in manifest], checkpoint, archive, run_id, fetch)
    reviews = read(root / "reviews.json", {})
    risks = read(root / "audit-priority.json", [])
    candidates = []
    archive_index = read(root / "archive-index.json", {})
    for item in manifest:
        url = item["url"]
        record = state["sources"][url]
        if record["retrieval"] != "retrieved":
            continue
        sha = record["observed"]["sha256"]
        record["archive_id"] = archive_index.get(sha)
        if record["observed"].get("page_hashes"):
            if urlparse(url).hostname not in ("docs.google.com", "drive.google.com"):
                candidates.append({**record, "url": url, "high_risk": url in risks})
    if state.get("audit_run") != run_id:
        state.update(audit_run=run_id, audits=[s["url"] for s in select_audits(candidates)])
    for item in manifest:
        url = item["url"]
        item["audit_due"] = url in state["audits"]
        item["rediscover"] = rediscovery_due(state["sources"][url], today)
    save(checkpoint, state)
    accepted = []
    dispositions = read(root / "dispositions.json", {})
    reviewed = set()
    unavailable = set()
    active_urls = {x["url"] for x in manifest}
    for item in manifest:
        url = item["url"]
        review = reviews.get(url, {})
        if any(link not in active_urls or state["sources"][link].get("retrieval") != "retrieved"
               or not matches(state["sources"][link], fp)
               for link, fp in review.get("supporting", {}).items()):
            held_link = {"url": url, "reason": "Supporting evidence changed or unavailable"}
            item["review_block"] = held_link
            continue
        if eligible(item, review, state["sources"][url]) and (
                not item["audit_due"] or review.get("reviewed") == run_id):
            accepted.append({**item, "scope": review["scope"]})
        note = dispositions.get(url, {})
        record = state["sources"][url]
        if (note.get("checked") == run_id and note.get("reason")
                and record["retrieval"] == "retrieved"
                and note.get("fingerprint") == record.get("observed")
                and note.get("status") in ("listing_checked", "snapshot_checked")):
            reviewed.add(url)
            for pair in note.get("not_published", []):
                if pair in item["scope"] and note["status"] == "listing_checked":
                    unavailable.add(tuple(pair))
    partial, held = targeted_changes(read(root / "targeted.json", []), manifest, state, master)
    held.extend(m["review_block"] for m in manifest if "review_block" in m)
    result = execute(accepted, master, reviews, checkpoint, archive, run_id, run_id, fetch,
                     additional=partial)
    state = read(checkpoint)
    for item in accepted:
        record = state["sources"][item["url"]]
        record["verified_scope"] = item["scope"]
        if item["audit_due"] or reviews[item["url"]].get("reviewed") == run_id:
            record["last_full_audit"] = run_id
    audited = [s["url"] for s in accepted if s["audit_due"]]
    covered = {tuple(pair) for s in accepted for pair in s["scope"]}
    needed = {tuple(pair) for s in manifest for pair in s["scope"]}
    queue = review_queue(manifest, state)
    missing = [s["url"] for s in manifest if state["sources"][s["url"]]["retrieval"] != "retrieved"]
    outcomes = []
    for item in manifest:
        if not item["primary"]:
            continue
        url = item["url"]
        record = state["sources"][url]
        outcomes.append(dict(url=url, scope=item["scope"], retrieval=record["retrieval"],
                             compared=[p for p in item["scope"] if tuple(p) in covered],
                             pending=[p for p in item["scope"] if tuple(p) not in covered | unavailable]))
    recheck = [ident for ident, finding in state["findings"].items()
               if finding["status"] == "recheck"]
    archive_pending = [s["url"] for s in manifest
                       if state["sources"][s["url"]]["retrieval"] == "retrieved"
                       and state["sources"][s["url"]]["observed"].get("page_hashes")
                       and not state["sources"][s["url"]].get("archive_id")]
    discoveries = new_links(manifest, state, archive, summary["years"])
    exceptions = exception_audits(state, manifest, needed - covered - unavailable, today)
    exceptions = [entry for entry in exceptions if entry["url"] not in audited]
    for entry in exceptions:
        state["sources"][entry["url"]]["last_exception_audit"] = entry["reviewed"]
    report = {"exception_audits": exceptions, "closure_notices": state.get("closure_notices", []), "recheck": recheck, "held": held, "discovery": discoveries, "archive_pending": archive_pending, **summary, "outcomes": outcomes, "not_published": sorted(unavailable - covered),
              "status": "review_required", "run_id": run_id,
              "cycle_complete": (not summary["unresolved"] and bool(outcomes)
                                 and len(audited) + len(exceptions) == len(state["audits"])
                                 and all(x["retrieval"] in ("retrieved", "failed") for x in outcomes)),
              "manifest": manifest, "failed": missing, "audits": state["audits"],
              "audited": audited, "pending_scope": sorted(needed - covered - unavailable),
              "review_queue": [q for q in queue if q["url"] not in audited and q["url"] not in reviewed],
              "findings": result["findings"], "coverage": result["coverage"]}
    if (not report["closure_notices"] and not summary["unresolved"] and not missing and needed == covered | unavailable
            and len(audited) == len(state["audits"]) and result["complete"]
            and not report["review_queue"] and not archive_pending and not discoveries and not held and not recheck):
        report["status"] = "compared"
    save(checkpoint, state)
    save(root / "report.json", report)
    save(root / "checkpoint.json", {
        "run_id": run_id, "status": report["status"],
        "state_sha256": digest(checkpoint.read_bytes()), "bundle_sha256": pack(root),
        "cycle_complete": report["cycle_complete"],
        "routes": len(outcomes), "exception_audits": len(exceptions), "audits": len(audited), "failed": len(missing)
    })
    return report


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("private_directory", type=Path)
    parser.add_argument("--date", type=date.fromisoformat)
    parser.add_argument("--retry", action="store_true")
    parser.add_argument("--google", action="store_true")
    args = parser.parse_args()
    os.umask(0o077)
    root = args.private_directory
    day = args.date or datetime.now(ZoneInfo("America/Detroit")).date()
    inputs = load_inputs() if args.google else read(root / "inputs.json")
    if not inputs:
        raise ValueError("Authenticated inputs.json required")

    def fetch(url):
        cached = root / day.isoformat() / digest(url.encode())
        if cached.exists():
            return cached.read_bytes()
        if urlparse(url).hostname in ("drive.google.com", "docs.google.com"):
            raise ValueError("Supply authenticated Drive export")
        return retrieve(url)

    result = cycle(inputs, root, day, fetch, args.retry)
    print(result["status"], result["distinct_routes"], "primary routes,",
          len(result["failed"]), "fetch failures,", len(result["audited"]), "audited")
    return 0 if result["status"] == "compared" else 2


if __name__ == "__main__":
    raise SystemExit(main())
