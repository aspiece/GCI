"""Read-only fallback planning; no vacancy status decisions."""
import argparse, json, pathlib, re, hashlib
from collections import Counter

def normalize(s):
    return " ".join(re.findall(r"[a-z0-9]+",s.lower()))

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--jobs",default="careers/jobs.json")
    p.add_argument("--sources",default="careers/source-review.json")
    p.add_argument("--queue",default="verification-review-queue.json")
    p.add_argument("--browser",default="browser-evidence.json")
    p.add_argument("--output",default="employer-fallback.json")
    a=p.parse_args()
    raw=pathlib.Path(a.jobs).read_bytes()
    baseline=hashlib.sha256(raw).hexdigest()
    jobs={j["id"]:j for j in json.loads(raw)["jobs"]}
    sources=json.loads(pathlib.Path(a.sources).read_text())["sources"]
    queue=json.loads(pathlib.Path(a.queue).read_text())
    browser=json.loads(pathlib.Path(a.browser).read_text())
    assert queue["baseline"]==browser["baseline"]==baseline
    plan=[]
    for q in queue["queue"]:
        if q["nextAction"] not in ("official_employer_search","inspect_exact_posting","current_inventory_check"): continue
        j=jobs[q["id"]]
        b=browser["results"].get(q["id"],{})
        name=normalize(j["employer"])
        matches=[{"name":s["name"],"url":s["officialUrl"]} for s in sources if normalize(s["name"])==name and s.get("officialUrl")]
        plan.append({"id":j["id"],"title":j["title"],"employer":j["employer"],"location":j["location"],"originalUrl":j["url"],"officialSources":matches,"searchQuery":f'{j["employer"]} {j["title"]} {j["location"]} careers',"nextAction":"review_browser_candidate" if b.get("applyControls") else "retrieve_official_inventory" if matches else "discover_official_hiring_route"})
    pathlib.Path(a.output).write_text(json.dumps({"baseline":baseline,"queue":plan},indent=2))
    print("Fallback routes:",Counter(q["nextAction"] for q in plan))
if __name__=="__main__": main()
