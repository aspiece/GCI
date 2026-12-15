"""Careers maintenance. The existing Detroit task owns review and GitHub writes."""
import argparse
import datetime as dt
import hashlib
import json
import math
from pathlib import Path
import subprocess
import time
import urllib.request
from zoneinfo import ZoneInfo

ZONE = ZoneInfo("America/Detroit")
FILES = ("jobs.json", "source-review.json", "maintenance-checkpoint.json")
ROOT = Path(__file__).resolve().parent
PUBLIC = "https://geneseelearninglab.com/careers/jobs.json"


def digest(value):
    raw = json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
    return hashlib.sha256(raw.encode()).hexdigest()


def check(condition, reason):
    if not condition:
        raise ValueError(reason)


def load(root):
    return tuple(json.loads((root / name).read_bytes()) for name in FILES)


def rotation(sources, day):
    monday = (day - dt.timedelta(days=day.weekday())).isoformat()
    due = sorted((s for s in sources if (s.get("lastAttemptedDate") or "") < monday),
                 key=lambda s: (s.get("lastAttemptedDate") or "", -(s.get("priorityScore") if isinstance(s.get("priorityScore"), (int,float)) else 50), s["name"].casefold()))
    return [s["name"] for s in due[:math.ceil(len(due) / (7 - day.weekday()))]]


def plan(board, roster, journal, day):
    same = journal.get("date") == day.isoformat()
    saved = journal.get("maintenance", {}) if same else {}
    recorded = {**saved.get("outcomes", {}), **saved.get("added", {})}
    queue = sorted(board["jobs"], key=lambda j: (j.get("deadlineAt") or j.get("deadline") or "9999",
                                                min(j["checked"], j["applicationVerified"])))
    discovery = journal.get("discovery", {}) if same else {}
    assigned = discovery.get("assigned", rotation(roster["sources"], day))
    present = {s["name"]: s for s in roster["sources"]}
    def done(j):
        e = recorded.get(j["id"], {})
        return (e.get("after") == digest(j) and e.get("url") == j["url"]
                and bool(e.get("reason")) and e.get("observedAt")
                and dt.datetime.fromisoformat(e["observedAt"]).astimezone(ZONE).date() == day)
    return dict(date=day.isoformat(), vacancies=[j["id"] for j in queue if not done(j)],
                assigned=assigned, sources=[n for n in assigned if n not in present or
                    discovery.get("reviews", {}).get(n, {}).get("after") != digest(present[n])],
                sunday=day.weekday() == 6)


def validate(root, new_ids):
    js = """
    const fs=require('fs'), root=process.argv[1];
    const v=new Function('globalThis',fs.readFileSync(root+'/validation.js','utf8')+'\\nreturn globalThis.CareerValidation;')({});
    const b=JSON.parse(fs.readFileSync(root+'/jobs.json')), now=new Date();
    const r=v.validateBoard(b,now), required=new Set(JSON.parse(process.argv[2]));
    if(r.fatal || r.errors.length || r.jobs.length!==b.jobs.length) throw Error(JSON.stringify([r.fatal,r.errors]));
    for(const j of r.jobs){
      if(!v.isVisible(j,now) || (required.has(j.id)&&!v.isCurrent(j,now))) throw Error(j.id);
    }
    console.log(JSON.stringify({stored:r.jobs.length,current:r.jobs.filter(j=>v.isCurrent(j,now)).length,
      pending:r.jobs.filter(j=>v.needsAvailabilityCheck(j,now)).length}));
    """
    return json.loads(subprocess.check_output(["node", "-e", js, str(root), json.dumps(sorted(new_ids))], stderr=subprocess.PIPE))


def audit(base, root, day):
    old, roster, prior = load(base)
    board, updated, journal = load(root)
    check((base/'validation.js').read_bytes() == (root/'validation.js').read_bytes(), 'validator changed')
    check(journal["date"] == day.isoformat(), "wrong day")
    m = journal["maintenance"]
    check(m["baseline"] == hashlib.sha256((base / FILES[0]).read_bytes()).hexdigest(), "wrong baseline")
    before = {j["id"]: j for j in old["jobs"]}
    after = {j["id"]: j for j in board["jobs"]}
    check(set(m["outcomes"]) == set(before), "incomplete review")
    check(set(m["added"]) == after.keys() - before.keys(), "unreviewed addition")
    renewed = set(m["added"])
    now = dt.datetime.now(ZONE)
    for key, e in list(m["outcomes"].items()) + list(m["added"].items()):
        observed = dt.datetime.fromisoformat(e["observedAt"]).astimezone(ZONE)
        check(observed.date() == day and observed <= now and e["reason"].strip(), key)
        j, original = after.get(key), before.get(key)
        if original:
            check(digest(original) == e["before"], key + " changed")
            if j is None:
                check(e["outcome"] in ("removed_confirmed", "removed_expired", "removed_invalid")
                      and e["url"] == original["url"] and e.get("closureEvidence"), key)
                continue
            check(original["added"] == j["added"], key)
            if e["outcome"] == "pending":
                allowed = {"lastAttemptedDate", "verificationStatus", "verificationNote"}
                check(j["verificationStatus"] == "recheck_pending" and
                      all(j.get(k) == original.get(k) for k in (j.keys() | original.keys()) - allowed)
                      and e.get("followUp"), key)
            else:
                check(e["outcome"] == "reverified" and e.get("applicationEvidence") == j["applicationEvidence"], key)
                renewed.add(key)
        if key in renewed:
            check(j["checked"] == j["applicationVerified"] == day.isoformat() and
                  j["verificationStatus"] != "recheck_pending" and j["verificationNote"].strip(), key)
        check(e["after"] == digest(j) and e["url"] == j["url"] and j["lastAttemptedDate"] == day.isoformat(), key)
    report = validate(root, renewed)
    discovery = journal["discovery"]
    check(discovery["assigned"] == plan(old, roster, prior, day)["assigned"], "wrong rotation")
    sources = {s["name"]: s for s in updated["sources"]}
    check(all(s["name"] in sources for s in roster["sources"]), "lost source")
    for name in discovery["assigned"] + discovery.get("additional", []):
        e = discovery["reviews"][name]
        check(e["after"] == digest(sources[name]) and e["notes"] and
              sources[name]["lastAttemptedDate"] == day.isoformat(), name)
        for route in ("official", "indeed", "linkedin", "web"):
            r = e["routes"][route]
            check(r["target"] and r["outcome"] in ("partial","blocked","complete","no match returned"), name)
    if day.weekday() == 6:
        check(discovery.get("sundayResearch"), "missing Sunday research")
    check(not discovery.get("unreviewed"), "unreviewed candidates")
    return dict(**report, reviewed=len(before), reverified=len(renewed)-len(m["added"]),
                added=len(m["added"]), removed=len(before.keys()-after.keys()),
                sources=len(discovery["reviews"]), digest=digest(board))


def readback(board):
    for attempt in range(8):
        try:
            with urllib.request.urlopen(PUBLIC + "?maintenance=" + str(time.time_ns()), timeout=15) as response:
                check(response.url.split("?")[0] == PUBLIC, "feed redirected")
                check(json.load(response) == board, "public feed mismatch")
            return dict(publicDigest=digest(board), observedAt=dt.datetime.now(ZONE).isoformat())
        except (OSError, ValueError):
            if attempt == 7:
                raise
            time.sleep(15)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["plan","audit","readback"])
    parser.add_argument("--base", type=Path)
    parser.add_argument("--root", type=Path, default=ROOT)
    args = parser.parse_args()
    today = dt.datetime.now(ZONE).date()
    if args.action == "plan":
        result = plan(*load(args.root), today)
    elif args.action == "audit":
        if not args.base:
            parser.error("audit needs --base pointing at untouched production careers directory")
        result = audit(args.base, args.root, today)
    else:
        result = readback(load(args.root)[0])
    print(json.dumps(result, indent=2))
