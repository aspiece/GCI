"""Collect browser evidence; never click Apply or publish."""
import argparse, json, pathlib, datetime, re, time, hashlib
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
    assert queue["baseline"]==hashlib.sha256(pathlib.Path(a.jobs).read_bytes()).hexdigest()
    by_id={j["id"]:j for j in jobs}
    targets=[q for q in queue["queue"] if q["nextAction"] in ("official_employer_search","inspect_exact_posting")]
    output=pathlib.Path(a.output)
    state=json.loads(output.read_text()) if output.exists() else {"baseline":queue["baseline"],"results":{}}
    assert state["baseline"]==queue["baseline"], "Browser checkpoint snapshot mismatch"
    assert set(state["results"]) <= {q["id"] for q in targets}, "Unexpected browser checkpoint IDs"
    targets=[q for q in targets if q["id"] not in state["results"]]
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True)
        for q in targets[:a.limit]:
            context=browser.new_context()
            try:
                result=collect(context.new_page(),by_id[q["id"]])
                state["results"][q["id"]]=result
                save(output,state)
                print(q["id"],result["outcome"],len(result.get("applyControls",[])),flush=True)
            finally: context.close()
            time.sleep(1)
        browser.close()
    save(output,state)
    print("Browser attempts (cumulative):",len(state["results"]))
    return 0
if __name__=="__main__": raise SystemExit(main())
