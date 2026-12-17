"""Read-only evidence for the one scheduled reviewer. A download is never a decision."""
import datetime as dt
import hashlib
import os
from pathlib import Path
import time
from urllib.parse import urlsplit

from maintenance import ROOT, ZONE, digest, load, plan, write
from verification_engine import retrieve


def collect(folder, root=ROOT):
    folder.mkdir(parents=True,exist_ok=True)
    board, roster, journal = load(root)
    day = dt.datetime.now(ZONE).date()
    work = plan(board,roster,journal,day)
    work.update(commit=os.environ.get("GITHUB_SHA"),board=digest(board),roster=digest(roster),
                baseline=hashlib.sha256((root/"jobs.json").read_bytes()).hexdigest())
    write(folder/"plan.json",work)
    jobs = {j["id"]:j for j in board["jobs"]}
    sources = {s["name"]:s for s in roster["sources"]}
    todo = [(k,jobs[k]) for k in work["vacancies"]]
    targets = {}
    for key,j in todo:
        source = sources.get(j["employer"])
        if source and source.get("officialUrl"):
            targets[source["name"]] = source
    for name in work["sources"]:
        if name in sources:
            targets[name] = sources[name]
    from json import loads
    def batch(name, items, fetch):
        file = folder/(name+".json")
        existing = loads(file.read_bytes()) if file.exists() else {}
        results = {}
        for key,item in items:
            prev=existing.get(key,{})
            if prev.get("date")==str(day) and prev.get("record")==digest(item):
                results[key]=prev
                continue
            results[key]=dict(date=str(day),record=digest(item),observation=fetch(key,item))
            write(file,{**existing,**results})
            time.sleep(0.5)
        write(file,results)
        return results
    http=batch("postings",todo,lambda k,j: retrieve(j))
    def inventory(name,s):
        u=s.get("officialUrl") or ""
        if urlsplit(u).scheme!="https":
            return {"outcome":"official route research needed"}
        return retrieve(dict(id=name,title=name,url=u))
    batch("inventories",targets.items(),inventory)
    inventory_targets = [(name, dict(id=name,title=name,url=s["officialUrl"]))
                         for name,s in targets.items()
                         if urlsplit(s.get("officialUrl") or "").scheme == "https"]
    unresolved=[(k,j) for k,j in todo if http[k]["observation"].get("classification") not in
                ("open_candidate","non_html_review")]
    if unresolved or inventory_targets:
        from browser_verification import collect as render, sync_playwright
        with sync_playwright() as pw:
            browser=pw.chromium.launch()
            def view(key,job):
                context=browser.new_context()
                try:
                    return render(context.new_page(),job)
                finally:
                    context.close()
            batch("rendered",unresolved,view)
            batch("rendered-inventories",inventory_targets,view)
            browser.close()
    print(f"{len(todo)} vacancy targets, {len(targets)} source targets. Review required.")


if __name__=="__main__":
    collect(Path("evidence"))
