"""Deterministic audit selection; selection never implies completion."""
from datetime import date,timedelta

def select_audits(sources,limit=2):
    candidates=[s for s in sources if not s.get("last_full_audit")]
    return sorted(candidates,key=lambda s:(not s.get("high_risk",False),s.get("last_check") or "",s["url"]))[:limit]

def rediscovery_due(source,today):
    if source.get("missing_attempts",0)<2: return False
    last=source.get("last_broad_search")
    return not last or today-date.fromisoformat(last[:10])>=timedelta(days=30)
