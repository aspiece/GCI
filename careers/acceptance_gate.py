"""Verify a committed maintenance change against its actual parent data and public feed."""
import datetime as dt
import json
import subprocess
import tempfile
from pathlib import Path

from maintenance import FILES, ROOT, ZONE, audit, check, digest, load, plan, readback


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
