"""Build review requests without interpreting source contents."""
from volatile import matches
def review_queue(manifest,state):
    requests=[]
    for source in manifest:
        url=source["url"]
        record=state.get("sources",{}).get(url,{})
        if record.get("retrieval")!="retrieved":
            requests.append({"url":url,"action":"recover_source","scope":source["scope"]})
            continue
        if not matches(record,record.get("verified_baseline")) or source.get("audit_due"):
            requests.append({"url":url,"action":"review_evidence","scope":source["scope"],
                             "fingerprint":record["observed"],
                             "requirements":["official source","all relevant pages","visual legend","program exceptions","explicit removal evidence"]})
    return requests
