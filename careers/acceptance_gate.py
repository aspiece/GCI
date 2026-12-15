"""Verify a committed maintenance change against its actual parent data and public feed."""
import datetime as dt
import json
import subprocess
import tempfile
from pathlib import Path

from maintenance import FILES, ROOT, ZONE, audit, check, digest, load, plan, readback


def challenge(base, day):
    """Try corrupting isolated copies of the actual decisions. Never write production."""
    from shutil import copytree
    from maintenance import manifest, write
    def reject(fn):
        try:
            fn()
        except ValueError:
            return
        raise AssertionError("unsafe change accepted")
    with tempfile.TemporaryDirectory() as t:
        root = Path(t)/"conflict"
        copytree(base,root)
        with (root/"jobs.json").open("ab") as f:
            f.write(b" ")
        reject(lambda:manifest(base,ROOT,root,day))
    for failure in ("pending","closure","discovery"):
        with tempfile.TemporaryDirectory() as t:
            root = Path(t)
            for name in (*FILES,"validation.js"):
                (root/name).write_bytes((ROOT/name).read_bytes())
            board,_,journal=load(root)
            outcomes=journal["maintenance"]["outcomes"]
            if failure=="pending":
                job=next((x for x in board["jobs"] if x["verificationStatus"]=="recheck_pending"),None)
                if not job:
                    continue
                job["checked"]="2000-01-01"
                outcomes[job["id"]]["after"]=digest(job)
                write(root/FILES[0],board)
            if failure=="closure":
                closed=next((x for x in outcomes.values() if x["outcome"].startswith("removed_")),None)
                if not closed:
                    continue
                closed["closureEvidence"]=""
            if failure=="discovery":
                journal["discovery"]["unreviewed"]=["missing review"]
            write(root/FILES[2],journal)
            reject(lambda:audit(base,root,day))


def main():
    day = dt.datetime.now(ZONE).date()
    board, sources, journal = load(ROOT)
    base = journal["baseCommit"]
    check(len(base) == 40 and all(c in "0123456789abcdef" for c in base), "invalid base")
    subprocess.run(["git", "merge-base", "--is-ancestor", base, "HEAD"], check=True)
    with tempfile.TemporaryDirectory() as directory:
        tmp = Path(directory)
        for name in (*FILES, "validation.js"):
            (tmp / name).write_bytes(subprocess.check_output(["git", "show", base + ":careers/" + name]))
        report = audit(tmp, ROOT, day)
        challenge(tmp,day)
        original, roster, previous = load(tmp)
        check(plan(original, roster, previous, day)["vacancies"], "empty baseline")
    resumed = plan(board, sources, journal, day)
    check(not resumed["vacancies"] and not resumed["sources"], "incomplete journal")
    check(journal['publication']['digest'] == digest(board), 'different publication payload')
    report.update(readback(board))
    report["commit"] = subprocess.check_output(["git", "rev-parse", "HEAD"], text=True).strip()
    report["publicMatch"] = report["digest"] == report["publicDigest"]
    report["resumeRemaining"] = 0
    print(json.dumps(report, indent=2))
    Path("acceptance-report.json").write_text(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
