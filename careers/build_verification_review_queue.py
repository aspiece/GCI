"""Generate a read-only research queue from actual retrieval evidence."""
import json, pathlib, argparse
from collections import Counter
def main():
    p=argparse.ArgumentParser()
    p.add_argument("--jobs",default="careers/jobs.json")
    p.add_argument("--journal",default="verification-journal.json")
    p.add_argument("--output",default="verification-review-queue.json")
    a=p.parse_args()
    jobs=json.loads(pathlib.Path(a.jobs).read_text())["jobs"]
    journal=json.loads(pathlib.Path(a.journal).read_text())
    results=journal["results"]
    assert set(results)=={j["id"] for j in jobs}, "Incomplete retrieval coverage"
    queue=[]
    for j in jobs:
        r=results[j["id"]]
        c=r.get("classification","retrieval_exception")
        route={"retrieval_exception":"official_employer_search","access_candidate":"official_employer_search","non_html_review":"current_inventory_check","closure_candidate":"corroborate_exact_closure","open_candidate":"confirm_exact_posting_and_apply"}.get(c,"inspect_exact_posting")
        queue.append({"id":j["id"],"title":j["title"],"employer":j.get("company",j.get("employer")),"url":j["url"],"classification":c,"nextAction":route,"status":"pending","retrievalEvidence":r})
    pathlib.Path(a.output).write_text(json.dumps({"baseline":journal["baseline"],"total":len(queue),"queue":queue},indent=2))
    print("Review routes:",Counter(x["nextAction"] for x in queue))
if __name__=="__main__": main()
