"""Collect HTTP evidence. Signal matches always require review."""
import argparse, json, pathlib, hashlib, datetime, urllib.request, urllib.error, time, os
from html.parser import HTMLParser
import re
import subprocess
from urllib.parse import urljoin, urlsplit
class Page(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts=[]
        self.skip=0
        self.controls=[]
        self.control=None
    def handle_starttag(self,tag,attrs):
        if tag in ("script","style"): self.skip+=1
        if tag in ("a","button") and not self.skip:
            a=dict(attrs)
            self.control={"tag":tag,"href":a.get("href"),"disabled":"disabled" in a or a.get("aria-disabled")=="true","label":a.get("aria-label","")}
    def handle_endtag(self,tag):
        if tag in ("script","style"): self.skip=max(0,self.skip-1)
        if self.control and tag==self.control["tag"]:
            self.controls.append(self.control)
            self.control=None
    def handle_data(self,data):
        if not self.skip:
            self.parts.append(data.strip())
            if self.control: self.control["label"]+=" "+data.strip()
def structured_jobs(html):
    def walk(obj):
        if isinstance(obj,list):
            for item in obj: yield from walk(item)
        elif isinstance(obj,dict):
            types=obj.get("@type",[])
            if isinstance(types,str): types=[types]
            if "JobPosting" in types:
                yield {k:obj[k] for k in ("title","identifier","hiringOrganization","jobLocation","validThrough","datePosted","url","directApply") if k in obj}
            if "@graph" in obj: yield from walk(obj["@graph"])
    records=[]
    for m in re.finditer(r'<script\b[^>]*type\s*=\s*["\']application/ld\+json["\'][^>]*>(.*?)</script\s*>',html,re.I|re.S):
        try: records.extend(walk(json.loads(m.group(1))))
        except (ValueError,TypeError): continue
    return records[:20]
def inspect(body, content_type, job):
    if body.startswith(b"%PDF"):
        try:
            raw = subprocess.check_output(["pdftotext", "-", "-"],input=body,
                                          timeout=12,stderr=subprocess.DEVNULL)
            return dict(classification="non_html_review", textExcerpt=raw.decode(errors="replace")[:32000],
                        inventoryRequired=True)
        except (OSError,subprocess.SubprocessError):
            return dict(classification="non_html_review",inventoryRequired=True,
                        error="PDF text unavailable, inspect the original notice")
    if "html" not in (content_type or "").lower():
        return {"classification":"non_html_review"}
    page=Page()
    html=body.decode("utf-8",errors="replace")
    page.feed(html)
    metadata=structured_jobs(html)
    text=" ".join(" ".join(page.parts).split())
    lower=text.lower()
    title=job["title"].lower()
    tokens=re.findall(r"[a-z0-9]+",title)
    matched=bool(tokens) and all(t in lower for t in tokens)
    patterns={"closure_candidate":r"no longer accepting applications|position has been filled|job is no longer available|posting has expired","access_candidate":r"verify you are human|access denied|captcha|just a moment","apply_candidate":r"\bapply(?: now| for this job| for this position)?\b"}
    evidence={}
    for key,pattern in patterns.items():
        m=re.search(pattern,lower)
        if m: evidence[key]=text[max(0,m.start()-90):m.end()+90]
    apply_controls=[x for x in page.controls if not x["disabled"] and re.search(r"\bapply\b",x["label"],re.I)]
    classification="manual_review"
    if "access_candidate" in evidence: classification="access_candidate"
    elif "closure_candidate" in evidence: classification="closure_candidate"
    elif matched and apply_controls: classification="open_candidate"
    links = []
    for c in page.controls:
        if c.get("href") and not c["disabled"]:
            try:
                url = urljoin(job.get("url",""), c["href"])
                if urlsplit(url).scheme=="https" and re.search(r"\.pdf|browsefile|job|career|apply|position|opening|vacanc|employment",url+" "+c["label"],re.I):
                    links.append([c["label"].strip()[:100],url[:2048]])
            except ValueError:
                continue
    return {"reviewLinks":links[:150],"classification":classification,"titleTokensPresent":matched,"applyControls":apply_controls[:10],"structuredJobs":metadata,"evidence":evidence,"textExcerpt":text[:18000]}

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
            result.update(inspect(body,result["contentType"],job))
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
