"""Collect browser evidence; never click Apply or publish."""
import argparse, json, pathlib, datetime, re, time
from playwright.sync_api import sync_playwright
from verification_engine import save

def collect(page, job):
    result={"id":job["id"],"url":job["url"],"attemptedAt":datetime.datetime.now(datetime.timezone.utc).isoformat(),"outcome":"pending_review"}
    try:
        response=page.goto(job["url"],wait_until="domcontentloaded",timeout=25000)
        page.wait_for_timeout(2000)
        body=page.locator("body").inner_text(timeout=5000)
        controls=[]
        for role in ("link","button"):
            matches=page.get_by_role(role,name=re.compile(r"\bapply\b",re.I))
            for i in range(min(matches.count(),20)):
                el=matches.nth(i)
                if el.is_visible() and el.is_enabled():
                    controls.append({"role":role,"label":el.inner_text(timeout=2000),"href":el.get_attribute("href",timeout=2000)})
        result.update(status=response.status if response else None,finalUrl=page.url,title=page.title(),textExcerpt=body[:8000],applyControls=controls,outcome="rendered_needs_review")
    except Exception as e:
        result["error"]=str(e)
    return result

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--jobs",default="careers/jobs.json")
    p.add_argument("--queue",default="verification-review-queue.json")
    p.add_argument("--output",default="browser-evidence.json")
    p.add_argument("--limit",type=int,default=10)
    a=p.parse_args()
    jobs=json.loads(pathlib.Path(a.jobs).read_text())["jobs"]
    queue=json.loads(pathlib.Path(a.queue).read_text())
    print("Queue loaded; inspect schema before selecting browser targets")
    # Explicit IDs avoid treating unrelated queue records as verified.
    return 0
if __name__=="__main__": raise SystemExit(main())
