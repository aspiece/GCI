"""Collect browser evidence; never click Apply or publish."""
import datetime, re
from playwright.sync_api import sync_playwright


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

