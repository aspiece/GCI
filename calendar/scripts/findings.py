"""Pure proposal reconciliation and digest selection. No external writes."""
import hashlib
import json

def identity(p):
    return hashlib.sha256(json.dumps([p["key"],p.get("old"),p.get("new")],sort_keys=True).encode()).hexdigest()

def reconcile(proposals, prior, current):
    records = dict(prior)
    for p in proposals:
        key=tuple(p["key"])
        ident=identity(p)
        old=records.get(ident,{})
        actual=current.get(key)
        status="resolved" if actual==p.get("new") else ("conflict" if actual!=p.get("old") else old.get("status","pending"))
        if status in ("resolved","recheck") and actual!=p.get("new"):
            status="pending"
        if old.get("status") != status:
            old = {k:v for k,v in old.items() if k != "notified"}
        records[ident]={**old,**p,"status":status}
    for ident,p in records.items():
        if current.get(tuple(p["key"]))==p.get("new"):
            records[ident]={**p,"status":"resolved"}
    return records

def digest(records, today):
    from datetime import date, timedelta
    start=date.fromisoformat(today)
    end=start+timedelta(days=30)
    items=[(i,p) for i,p in records.items() if p["status"] in ("pending","conflict") and not p.get("notified")]
    def order(item):
        p=item[1]
        day=date.fromisoformat(p["key"][2])
        return (not(start<=day<=end),p["key"][0],day)
    return sorted(items,key=order)
