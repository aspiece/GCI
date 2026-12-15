"""Validate a collector ZIP against trusted Git revisions before using evidence."""
import argparse
import datetime as dt
import hashlib
import json
from io import BytesIO
from pathlib import Path
import re
import subprocess
from zipfile import ZipFile

from maintenance import FILES, ZONE, check, digest, plan

INPUTS = sorted(["careers/" + name for name in
                 (*FILES, "validation.js", "maintenance.py", "collect.py", "OPERATING-POLICY.md")]
                + ["skills/genesee-careers-maintenance/SKILL.md"])


def verify(archive, expected, commit, base, day, *, destination=None):
    check(all(re.fullmatch("[0-9a-f]{40}", sha) for sha in (commit, base)), "use full Git SHAs")
    raw = archive.read_bytes()
    check(hashlib.sha256(raw).hexdigest() == expected.removeprefix("sha256:"), "archive digest")
    with ZipFile(BytesIO(raw)) as z:
        check(len(set(z.namelist())) == len(z.namelist()), "duplicate entry")
        check(sum(i.file_size for i in z.infolist()) <= 256 * 1024**2, "oversized archive")
        check(z.testzip() is None, "bad CRC")
        check("snapshot/COMMIT" in z.namelist(), "missing snapshot")
        check(z.read("snapshot/COMMIT") == (commit + "\n").encode(), "collector revision")
        sums = []
        data = {}
        for path in INPUTS:
            content = z.read("snapshot/" + path)
            for ref in {commit, base}:
                check(content == subprocess.check_output(["git", "show", ref + ":" + path]),
                      "snapshot mismatch " + ref + " " + path)
            sums.append(hashlib.sha256(content).hexdigest() + "  " + path + "\n")
            data[path] = content
        check(z.read("snapshot/SHA256SUMS") == "".join(sums).encode(), "snapshot manifest")
        board, roster, journal = (json.loads(data["careers/" + name]) for name in FILES)
        work = plan(board, roster, journal, day)
        work.update(commit=commit, board=digest(board), roster=digest(roster),
                    baseline=hashlib.sha256(data["careers/jobs.json"]).hexdigest())
        check(json.loads(z.read("plan.json")) == work, "plan, date or baseline mismatch")
        jobs = {j["id"]: j for j in board["jobs"]}
        sources = {s["name"]: s for s in roster["sources"]}
        targets = set(work["sources"])
        targets.update(jobs[k]["employer"] for k in work["vacancies"]
                       if sources.get(jobs[k]["employer"], {}).get("officialUrl"))

        def records(name, keys, original):
            rows = json.loads(z.read(name + ".json"))
            check(set(rows) == set(keys), name + " coverage")
            for key, row in rows.items():
                check(row["date"] == str(day) and row["record"] == digest(original[key])
                      and isinstance(row["observation"], dict) and row["observation"],
                      name + " stale or empty: " + key)
                obs = row["observation"]
                target = original[key].get("officialUrl" if name == "inventories" else "url") or ""
                if name == "inventories" and not target.startswith("https://"):
                    check(obs == {"outcome": "official route research needed"}, key)
                    continue
                when = dt.datetime.fromisoformat(obs["attemptedAt"])
                check(obs["id"] == key and obs["url"] == target and when.tzinfo
                      and when.astimezone(ZONE).date() == day and when <= dt.datetime.now(ZONE),
                      name + " observation mismatch: " + key)
            return rows

        postings = records("postings", work["vacancies"], jobs)
        records("inventories", targets, sources)
        unresolved = [k for k, row in postings.items() if row["observation"].get("classification")
                      not in ("open_candidate", "non_html_review")]
        if unresolved or "rendered.json" in z.namelist():
            records("rendered", unresolved, jobs)
        if destination is not None:
            destination.mkdir(parents=True, exist_ok=False)
            for name, content in data.items():
                path = destination / name
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(content)
        return dict(date=str(day), inputs=len(sums), postings=len(postings),
                    inventories=len(targets), rendered=len(unresolved), board=work["board"])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("digest", help="GitHub artifact SHA-256")
    parser.add_argument("commit", help="collector run SHA")
    parser.add_argument("base", help="frozen production SHA")
    args = parser.parse_args()
    print(json.dumps(verify(args.archive, args.digest, args.commit, args.base,
                            dt.datetime.now(ZONE).date()), indent=2))
