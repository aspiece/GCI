"""Validate a restored checkpoint before continuing a read-only run."""
import argparse, hashlib, json, pathlib
def main():
    p=argparse.ArgumentParser()
    p.add_argument("--jobs",default="careers/jobs.json")
    p.add_argument("--journal",default="verification-journal.json")
    a=p.parse_args()
    raw=pathlib.Path(a.jobs).read_bytes()
    jobs=json.loads(raw)["jobs"]
    journal=json.loads(pathlib.Path(a.journal).read_text())
    assert journal["baseline"]==hashlib.sha256(raw).hexdigest(), "Snapshot mismatch"
    assert journal["total"]==len(jobs), "Total mismatch"
    ids={j["id"] for j in jobs}
    assert set(journal["results"])<=ids, "Unknown job IDs"
    assert all(k==v["id"] for k,v in journal["results"].items()), "Record identity mismatch"
    print("Restored",len(journal["results"]),"of",len(jobs),"records")
if __name__=="__main__": main()
