"""Read-only vacancy retrieval experiment. Never publishes or renews jobs."""
import argparse, json, pathlib, hashlib, datetime, urllib.request, urllib.error, time, os
from concurrent.futures import ThreadPoolExecutor
def save(path, data):
    tmp=path.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, indent=2))
    os.replace(tmp,path)
def retrieve(job):
    result={"id":job["id"],"url":job["url"],"attemptedAt":datetime.datetime.now(datetime.timezone.utc).isoformat()}
    try:
        req=urllib.request.Request(job["url"],headers={"User-Agent":"GeneseeLearningLab vacancy verification/1.0"})
        with urllib.request.urlopen(req,timeout=20) as response:
            body=response.read(2_000_000)
            result.update(status=response.status,finalUrl=response.url,contentType=response.headers.get("Content-Type"),bytes=len(body),bodySha256=hashlib.sha256(body).hexdigest(),outcome="retrieved_needs_review")
    except urllib.error.HTTPError as e:
        result.update(status=e.code,outcome="pending_review",error=str(e))
    except Exception as e:
        result.update(outcome="pending_review",error=str(e))
    return result
def main():
    p=argparse.ArgumentParser()
    p.add_argument("--jobs",default="careers/jobs.json")
    p.add_argument("--journal",default="verification-journal.json")
    p.add_argument("--limit",type=int,default=0)
    a=p.parse_args()
    raw=pathlib.Path(a.jobs).read_bytes()
    jobs=json.loads(raw)["jobs"]
    baseline=hashlib.sha256(raw).hexdigest()
    path=pathlib.Path(a.journal)
    state=json.loads(path.read_text()) if path.exists() else {"baseline":baseline,"total":len(jobs),"results":{}}
    if state["baseline"]!=baseline: raise SystemExit("Snapshot changed; use a new journal")
    pending=[j for j in jobs if j["id"] not in state["results"]]
    if a.limit: pending=pending[:a.limit]
    # Sequential requests avoid bursts against employer sites.
    for job in pending:
        result=retrieve(job)
        state["results"][job["id"]]=result
        state["retrievalComplete"]=len(state["results"])==len(jobs)
        save(path,state)
        print(job["id"],result["outcome"],flush=True)
        time.sleep(1)
    print(f'{len(state["results"])}/{len(jobs)} attempted')
    return 0 if len(state["results"])==len(jobs) else 2
if __name__=="__main__": raise SystemExit(main())
