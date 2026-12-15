"""Deterministic audit selection; selection never implies completion."""
from datetime import date,timedelta

def select_audits(sources,limit=2):
    candidates=[s for s in sources if not s.get("last_full_audit")]
    return sorted(candidates,key=lambda s:(not s.get("high_risk",False),s.get("last_check") or "",s["url"]))[:limit]

def rediscovery_due(source,today):
    if source.get("missing_attempts",0)<2: return False
    last=source.get("last_broad_search")
    return not last or today-date.fromisoformat(last[:10])>=timedelta(days=30)

def exception_audits(state, manifest, pending, today):
    """Only acknowledge an inspected PDF. Never certify an attendance scope."""
    scopes = {item["url"]: {tuple(pair) for pair in item["scope"]} for item in manifest}
    result = []
    for url in state["audits"]:
        source = state["sources"].get(url, {})
        note = source.get("exception_review", {})
        observed = source.get("observed") or {}
        if (source.get("retrieval") != "retrieved" or not observed.get("page_hashes")
                or note.get("fingerprint") != observed or not note.get("all_pages") is True
                or not note.get("legend") is True or not note.get("issues")):
            continue
        try:
            age = (today - date.fromisoformat(note["reviewed"])).days
            pairs = {tuple(issue["scope"]) for issue in note["issues"] if issue["reason"].strip()}
        except (KeyError, TypeError, AttributeError, ValueError):
            continue
        if (0 <= age <= 7 and len(pairs) == len(note["issues"])
                and pairs <= (scopes.get(url, set()) & pending)):
            result.append({"url":url, "reviewed":note["reviewed"], "issues":note["issues"]})
    return result
