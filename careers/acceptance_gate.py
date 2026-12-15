"""Read-only acceptance audit. Retrieval alone never passes maintenance."""
import json, pathlib, hashlib
from collections import Counter
def read(p):
    return json.loads(pathlib.Path(p).read_text())
def main():
    raw=pathlib.Path("careers/jobs.json").read_bytes()
    ids={j["id"] for j in json.loads(raw)["jobs"]}
    baseline=hashlib.sha256(raw).hexdigest()
    journal=read("verification-journal.json")
    browser=read("browser-evidence.json")
    fallback=read("fallback-evidence.json")
    assert all(x["baseline"]==baseline for x in (journal,browser,fallback))
    assert set(journal["results"])==ids
    report={"baseline":baseline,"vacancies":len(ids),"httpAttempts":len(journal["results"]),"browserAttempts":len(browser["results"]),"inventoryAttempts":len(fallback["results"]),"httpClassifications":dict(Counter(r.get("classification","retrieval_exception") for r in journal["results"].values())),"verifiedDecisions":0,"discoveryComplete":False,"publicationVerified":False,"accepted":False,"blockers":["Exact vacancy decisions not yet established","New vacancy discovery not executed","Validated publication not executed"]}
    pathlib.Path("acceptance-report.json").write_text(json.dumps(report,indent=2))
    print(json.dumps(report,indent=2))
    return 1
if __name__=="__main__": raise SystemExit(main())
