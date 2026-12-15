"""Offline recovery exercise. Synthetic decisions stay in a disposable local Git repo."""
import datetime as dt
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
from threading import Thread
from unittest.mock import patch

import maintenance as engine
from maintenance import FILES, ZONE, check, load, write
from verify_snapshot import verify


def exercise(archive, checksum, commit, base_sha, root):
    today = dt.datetime.now(ZONE).date()
    verified = verify(archive, checksum, commit, base_sha, today, destination=root / "snapshot")
    base = root / "snapshot/careers"
    live = root / "local/careers"
    shutil.copytree(base, live)
    local = live.parent

    def git(*args):
        return subprocess.check_output(["git", "-C", str(local), "-c", "user.name=Dry Run",
                                        "-c", "user.email=dry-run@example.invalid", *args])

    def save(label):
        git("add", "careers")
        git("commit", "-qm", label)
        return git("rev-parse", "HEAD").decode().strip()

    def run(action, *args):
        return json.loads(subprocess.check_output([sys.executable, str(base / "maintenance.py"),
                                                   action, *map(str, args)]))

    git("init", "-q")
    save("Frozen inputs")
    decisions = run("init", "--root", base, "--commit", base_sha)
    decisions["summary"] = {"exercise": "synthetic, never publish"}
    work = run("plan", "--root", base)
    board = load(base)[0]
    jobs = {j["id"]: j for j in board["jobs"]}
    tasks = [("jobs", k) for k in work["vacancies"]] + [("sources", k) for k in work["sources"]]
    check(len(tasks) > 20, "need multiple batches")
    if work["sunday"]:
        decisions["sundayResearch"] = {"exercise": "simulated only"}
    last = None
    checkpoints = []
    batches = [tasks[i:i+17] for i in range(0, len(tasks), 17)]
    for i, batch in enumerate([[], *batches]):
        # Restore from a saved Git object, never the previous process's staging directory.
        if last:
            saved = json.loads(git("show", last + ":careers/" + FILES[2]))
            check(saved["baseCommit"] == base_sha and saved["publication"]["status"] == "staged",
                  "wrong checkpoint")
            decisions = saved["decisions"]
        for section, key in batch:
            when = dt.datetime.now(ZONE).isoformat()
            if section == "jobs":
                record = dict(before=decisions["before"][key], observedAt=when, outcome="pending",
                              reason="Synthetic interruption test", evidenceUrl=jobs[key]["url"],
                              followUp="Exercise only")
            else:
                routes = {r: dict(target=key + " " + r, outcome="blocked", reason="Exercise only")
                          for r in ("official", "indeed", "linkedin", "web")}
                record = dict(before=decisions["sourceBefore"][key], observedAt=when,
                              notes="Synthetic interruption test", outcome="blocked", routes=routes,
                              followUp="Exercise only")
            decisions[section][key] = record
        stage = root / ("stage-" + str(i))
        write(root / "input.json", decisions)
        args = ("--base", base, "--root", stage)
        remaining = run("stage", *args, "--input", root / "input.json")
        check(remaining == run("plan", "--root", stage), "restart diverged")
        for section, field in (("jobs", "vacancies"), ("sources", "sources")):
            check(remaining[field] == [k for k in work[field] if k not in decisions[section]],
                  "replayed or skipped " + field)
        if not remaining["vacancies"] and not remaining["sources"]:
            break
        shutil.copyfile(stage / FILES[2], live / FILES[2])
        last = save("Persist partial checkpoint")
        checkpoints.append(last)
        shutil.rmtree(stage)
        (root / "input.json").unlink()
        del decisions
    # Exercise conflict rejection on a separate copy. Never touch the frozen inputs.
    conflict = root / "conflict"
    shutil.copytree(live, conflict)
    with (conflict / FILES[0]).open("ab") as stream:
        stream.write(b" ")
    try:
        engine.manifest(base, stage, conflict, today)
    except ValueError as error:
        check(str(error) == "live conflict: jobs.json", "unexpected rejection")
    else:
        raise ValueError("accepted changed live board")
    result = run("manifest", *args, "--live", live)
    entries = result["tree_elements"]
    check({e["path"] for e in entries} == {"careers/" + n for n in FILES}, "manifest paths")
    for entry in entries:
        (local / entry["path"]).write_text(entry["content"])
    final = save("Isolated manifest")
    for name in FILES:
        check(git("show", final + ":careers/" + name) == (stage / name).read_bytes(), name)
    landed = load(live)[2]
    check(landed["publication"]["status"] == "awaiting_readback" and
          landed["publication"]["digest"] == engine.digest(load(live)[0]),
          "readback recovery failed")
    report = run("audit", "--base", base, "--root", live)
    check(report == result["report"], "audit mismatch")
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=str(live))) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            with patch.object(engine, "PUBLIC", f"http://127.0.0.1:{server.server_port}/jobs.json"):
                readback = engine.readback(load(stage)[0])
        finally:
            server.shutdown()
    check(readback["publicDigest"] == report["digest"], "isolated readback mismatch")
    return dict(verified=verified, syntheticAudit=report, checkpoints=len(checkpoints),
                isolatedReadback=True, productionWrite=False)


if __name__ == "__main__":
    archive, checksum, commit, base = sys.argv[1:]
    with TemporaryDirectory() as tmp:
        print(json.dumps(exercise(Path(archive), checksum, commit, base, Path(tmp)), indent=2))
