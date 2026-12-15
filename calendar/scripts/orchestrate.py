"""Offline orchestration; explicit normalized evidence required."""
from volatile import matches
from engine import run, save
from compare import compare
from findings import reconcile, digest, identity
from pathlib import Path
import json

def execute(manifest, master, evidence, checkpoint, archive, run_id, today, fetch, additional=()):
    state=run([s["url"] for s in manifest],checkpoint,archive,run_id,fetch)
    proposals=list(additional)
    coverage=[]
    for source in manifest:
        url=source["url"]
        observed=state["sources"][url]
        review=evidence.get(url,{})
        complete=(observed["retrieval"]=="retrieved" and
                  matches(observed,review.get("fingerprint")) and
                  review.get("complete") is True and
                  review.get("all_pages_reviewed") is True)
        result=compare(master,review.get("rows",[]),{tuple(s) for s in source["scope"]},complete)
        # Absence is not evidence of a normal attendance day.
        # Removal requires explicit, date-specific reviewed evidence.
        removals={tuple(k) for k in review.get("verified_removals",[])}
        proposals.extend({**p, "url": url, "fingerprint": observed["observed"]}
                         for p in result["proposals"]
                         if p["new"] is not None or tuple(p["key"]) in removals)
        if complete:
            observed["verified_baseline"]=observed["observed"]
            observed["last_full_comparison"]=str(today)
            observed["comparison"]="compared"
        coverage.append({"url":url,"status":result["status"]})
    current={(r["school"],r["year"],r["date"],r.get("group","all")):r["event"] for r in master}
    prior = state.get("findings", {})
    # Superseded or inaccessible evidence remains in history but must
    # never appear as an actionable change without a matching review.
    active = {identity(p) for p in proposals}
    for ident, p in prior.items():
        if ident not in active and p["status"] != "resolved":
            p["status"] = "recheck"
    records=reconcile(proposals,prior,current)
    state.update(findings=records,coverage=coverage)
    save(checkpoint,state)
    return {"coverage":coverage,"findings":digest(records,today),
            "complete":all(c["status"]=="compared" for c in coverage) and bool(coverage)}
