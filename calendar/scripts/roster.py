"""Map live roster without guessing school aliases or source coverage."""
from collections import defaultdict
from urllib.parse import urlparse

HEADERS=("School name","School website","Calendar link / collected source","Where to look for calendar","Link status")

def map_roster(rows, master_names, aliases=None):
    aliases=aliases or {}
    if not rows or tuple(rows[0][:5])!=HEADERS:
        raise ValueError("Unexpected roster headers")
    sources=defaultdict(list)
    unresolved=[]
    for row in rows[1:]:
        if not row or not row[0]:
            continue
        school,website,url,notes,status=(list(row)+[None]*5)[:5]
        target=aliases.get(school,school)
        if target not in master_names:
            unresolved.append({"school":school,"reason":"unmapped master school"})
        if not url or urlparse(url).scheme!="https":
            unresolved.append({"school":school,"reason":"missing HTTPS source"})
            continue
        host=urlparse(url).hostname
        collected=host in ("docs.google.com","drive.google.com") or "Collected" in (status or "")
        sources[url].append({"school":school,"master_school":target if target in master_names else None,
                             "website":website,"notes":notes,"status":status,
                             "requires_original_verification":collected})
    return {"sources":dict(sources),"unresolved":unresolved}
