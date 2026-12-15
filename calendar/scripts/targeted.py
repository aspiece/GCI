"""Validate date-specific evidence without certifying an entire calendar."""
from volatile import matches
from datetime import date
from urllib.parse import urlparse


def supported(item, sources, scopes):
    """All supporting URLs must be live, in scope and content matched to review."""
    pair = (item["school"], item["year"])
    evidence = item.get("evidence", {})
    if not evidence or not item.get("reason") or item.get("official") is not True:
        return False
    for url, fp in evidence.items():
        record = sources.get(url, {})
        if (urlparse(url).hostname in ("docs.google.com", "drive.google.com")
                or pair not in scopes.get(url, set())
                or record.get("retrieval") != "retrieved"
                or not fp or not matches(record,fp)):
            return False
    return True


def targeted_changes(items, manifest, state, master):
    scopes = {m["url"]: {tuple(s) for s in m["scope"]} for m in manifest}
    current = {(r["school"], r["year"], r["date"], r.get("group", "all")): r["event"]
               for r in master}
    proposals, held = [], []
    seen = set()
    for item in items:
        day = date.fromisoformat(item["date"])
        year = day.year if day.month >= 7 else day.year - 1
        key = (item["school"], item["year"], item["date"], item.get("group", "all"))
        if key in seen or item["year"] != f"{year}-{(year+1)%100:02d}" or not item.get("new"):
            raise ValueError("Invalid date-specific proposal")
        seen.add(key)
        if current.get(key) == item["new"]:
            continue
        if (not supported(item, state["sources"], scopes)
                or current.get(key) != item["old"]):
            held.append(key)
            continue
        proposals.append(dict(key=key, old=item["old"], new=item["new"],
                              evidence=item["evidence"], reason=item["reason"]))
    return proposals, held
