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


def required_discovery_routes(source):
    """School discovery uses official district and authorized hiring portals only."""
    name = source["name"]
    school = (name.endswith((" Schools", " School District", " School academies", " ISD", " RESD"))
              or name in {"GISD/GECS", "GISD Red Rover", "GECS Red Rover",
                          "GISD official hiring hub", "GISD school directory",
                          "Mid-Michigan Area Public Schools Consortium",
                          "Genesee County public school academies",
                          "Shiawassee County Employment Consortium",
                          "Oakland Human Resources Consortium", "Livingston ESA",
                          "Livingston ESA Application Consortium"})
    return ("official",) if school else ("official", "indeed", "linkedin", "web")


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
        for route in required_discovery_routes(sources[name]):
            r = e["routes"][route]
            check(r["target"] and r["outcome"] in ("partial","blocked","complete","no match returned"), name)
    if day.weekday() == 6:
        check(discovery.get("sundayResearch"), "missing Sunday research")
    check(not discovery.get("unreviewed"), "unreviewed candidates")
    check(len(sources)==len(updated["sources"]), "duplicate source names")
    check(set(discovery["reviews"]) == set(discovery["assigned"]) | set(discovery.get("additional",[])),
          "unaccounted source decisions")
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



def write(path, obj):
    temp = path.with_suffix(".tmp")
    temp.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n")
    temp.replace(path)


def stage(base, root, decisions, day):
    """Rebuild from the frozen baseline and accumulated, reviewed observations."""
    board, roster, old = load(base)
    job_map = {j["id"]: j for j in board["jobs"]}
    sources = {s["name"]: s for s in roster["sources"]}
    assigned = plan(board, roster, old, day)["assigned"]
    date = str(day)
    now = dt.datetime.now(ZONE)
    check(decisions["date"] == date, "stale decisions")
    check(decisions["baseline"] == digest(board), "stale board")
    check(decisions["roster"] == digest(roster), "stale roster")
    check(root.resolve() != base.resolve(), "preserve baseline")
    root.mkdir(parents=True, exist_ok=True)
    (root/"validation.js").write_bytes((base/"validation.js").read_bytes())
    execution = dict(date=date, status="in_progress", primaryStarted=True,
                     retryUsed=decisions.get("retryUsed", False), publicationVerified=False,
                     lastProgressAt=now.isoformat())
    maintenance = dict(baseline=hashlib.sha256((base/FILES[0]).read_bytes()).hexdigest(),
                       outcomes={}, added={})
    discovery = dict(assigned=assigned, reviews={}, unreviewed=decisions.get("unreviewed",[]),
                     sundayResearch=decisions.get("sundayResearch"))
    journal = dict(date=date, baseCommit=decisions["baseCommit"], maintenance=maintenance,
                   discovery=discovery, execution=execution, publication={"status":"staged"})
    check(len(decisions["baseCommit"]) == 40, "missing base commit")
    for key, record in decisions["jobs"].items():
        e = dict(record)
        obs = dt.datetime.fromisoformat(e["observedAt"])
        check(obs.tzinfo and obs.astimezone(ZONE).date()==day and obs<=now and
              e["reason"].strip() and e["evidenceUrl"].startswith("https://"), key)
        j = job_map.get(key)
        outcome = e["outcome"]
        if outcome == "added":
            j = dict(e.pop("record"))
            check(key not in job_map and key == j["id"] and j["added"] == date, key)
            job_map[key] = j
            maintenance["added"][key] = e
        else:
            check(j and digest(j) == e["before"], key + " stale record")
            maintenance["outcomes"][key] = e
            e.update(id=key, url=j["url"], title=j["title"], employer=j["employer"])
            if outcome.startswith("removed_"):
                check(outcome in ("removed_confirmed","removed_expired","removed_invalid")
                      and e.get("closureEvidence"), key)
                del job_map[key]
                continue
        if outcome == "pending":
            check(e.get("followUp") and not e.get("changes"), key)
            j["verificationStatus"] = "recheck_pending"
        else:
            check(outcome in ("added","reverified") and e.get("qualification") and e.get("deadline"), key)
            changes = e.pop("changes", {})
            check(not ({"id","added","verificationNote","checked","applicationVerified"} & changes.keys()), key)
            j.update(changes)
            check(j["url"] == e["evidenceUrl"], key)
            platform = j["source"] in ("Indeed","LinkedIn")
            j.update(applicationEvidence=e["applicationEvidence"], checked=date, applicationVerified=date,
                     verificationStatus="platform_listed" if platform else "verified")
        j["lastAttemptedDate"] = date
        j["verificationNote"] = (j.get("verificationNote","") + "\n" + date + " " + e["reason"]).strip()
        e.update(url=j["url"], after=digest(j))
    for employer, record in decisions.get("hosts",{}).items():
        check(record["corroboration"].startswith("https://") and record["reason"].strip(),employer)
        hosts = board["approvedHosts"].setdefault(employer,[])
        if record["host"] not in hosts:
            hosts.append(record["host"])
    for name, record in decisions["sources"].items():
        s = sources[name]
        check(record["before"] == digest(s), name)
        outcome = record["outcome"]
        check(outcome in ("complete","partial","blocked") and record["notes"].strip(),name)
        check(outcome != "complete" or record.get("inventoryEvidence"),name)
        when = dt.datetime.fromisoformat(record["observedAt"])
        check(when.tzinfo and when.astimezone(ZONE).date()==day and when<=now,name)
        s.update(lastAttemptedDate=date,lastAttemptedAt=record["observedAt"],outcome=outcome,
                 inventoryScope=outcome,notes=(s.get("notes","")+"\n"+date+" "+record["notes"]).strip())
        if outcome == "complete":
            s.update(lastSuccessfulReviewDate=date,lastCompleteInventoryReviewDate=date)
        discovery["reviews"][name] = dict(record,after=digest(s))
    for s in decisions.get("newSources",[]):
        check(s["name"] not in sources and s["officialUrl"].startswith("https://") and
              all(x.get("officialUrl")!=s["officialUrl"] for x in sources.values()) and s["notes"],s["name"])
        sources[s["name"]] = s
        roster["sources"].append(s)
    discovery["additional"] = [n for n in discovery["reviews"] if n not in assigned]
    board["jobs"] = list(job_map.values())
    if digest(board) != decisions["baseline"]:
        board.update(updated=date,updatedAt=now.isoformat(timespec="seconds"))
        write(root/FILES[0],board)
    else:
        (root/FILES[0]).write_bytes((base/FILES[0]).read_bytes())
    summary = dict(decisions["summary"])
    summary.update(date=date,startingVacancies=len(load(base)[0]["jobs"]),startingSources=len(load(base)[1]["sources"]),
                   attemptedIds=list(maintenance["outcomes"]),sourceNames=list(discovery["reviews"]),
                   rotationTarget=len(assigned),added=list(maintenance["added"]),
                   removed=[k for k in maintenance["outcomes"] if k not in job_map])
    roster.update(updated=date,latestScheduledRun=summary)
    journal["publication"]["digest"] = digest(board)
    journal["decisions"] = decisions
    write(root/FILES[1],roster)
    write(root/FILES[2],journal)
    remaining = plan(board, roster, journal, day)
    if not remaining["vacancies"] and not remaining["sources"] and not discovery["unreviewed"]:
        audit(base,root,day)
        execution.update(vacanciesComplete=True,coreSourcesComplete=True,discoveryCheckpointed=True,
                         validationPassed=True)
        journal["publication"]["status"]="awaiting_readback"
        write(root/FILES[2],journal)
    return remaining


def manifest(base, root, live, day):
    """Produce exactly the Git tree entries authorized by the checked baseline."""
    report = audit(base, root, day)
    staged = load(root)[2]
    check(staged["publication"]["digest"] == report["digest"], "wrong publication digest")
    live_journal = load(live)[2]
    if live_journal != load(base)[2]:
        check(live_journal.get("date")==str(day) and live_journal.get("baseCommit")==staged["baseCommit"]
              and live_journal.get("publication",{}).get("status")=="staged", "checkpoint conflict")
        for section in ("jobs","sources"):
            check(all(staged["decisions"][section].get(k)==v for k,v in live_journal["decisions"][section].items()),
                  "review conflict")
    for name in ("jobs.json","source-review.json","validation.js"):
        check((live/name).read_bytes() == (base/name).read_bytes(), "live conflict: " + name)
    entries = []
    for name in FILES:
        if (root/name).read_bytes() != (live/name).read_bytes():
            entries.append(dict(path="careers/"+name,mode="100644",type="blob",content=(root/name).read_text()))
    return dict(report=report,tree_elements=entries)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["plan","audit","readback","stage","manifest","init"])
    parser.add_argument("--base", type=Path)
    parser.add_argument("--root", type=Path, default=ROOT)
    parser.add_argument("--input",type=Path)
    parser.add_argument("--live",type=Path)
    parser.add_argument("--commit")
    args = parser.parse_args()
    today = dt.datetime.now(ZONE).date()
    if args.action == "plan":
        result = plan(*load(args.root), today)
    elif args.action == "init":
        b,s,j = load(args.root)
        check(args.commit and len(args.commit)==40, "pass --commit with current main SHA")
        result=dict(date=str(today),baseCommit=args.commit,baseline=digest(b),roster=digest(s),
                    summary={}, jobs={},sources={},
                    before={r["id"]:digest(r) for r in b["jobs"]},
                    sourceBefore={r["name"]:digest(r) for r in s["sources"]})
    elif args.action == "stage":
        result=stage(args.base,args.root,json.loads(args.input.read_bytes()),today)
    elif args.action == "manifest":
        result=manifest(args.base,args.root,args.live,today)
    elif args.action == "audit":
        if not args.base:
            parser.error("audit needs --base pointing at untouched production careers directory")
        result = audit(args.base, args.root, today)
    else:
        result = readback(load(args.root)[0])
    print(json.dumps(result, indent=2))
