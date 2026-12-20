"""Use a fresh directory for each paid sandbox campaign. See climb/README.md."""
import json
import os
import sys
import time
from pathlib import Path

from calibrate import decision, fixtures
from experiment import DATA, DESIGN, TASKS
from live import FREE, ROWS, Start, assignment, run, store, worker


def plan(args):
    if args == ["tool-check"]:
        from tool_check import panel
        return [panel(assignment)]
    if args == ["fleet"]:
        pilot = [assignment("prep", row, task) for task in TASKS for row in DESIGN["pilot_rows"]]
        groups = json.loads((DATA / "manifests.json").read_text())
        waves = [g["manifest"] for g in groups if g["label"] in ("audio", "bakery", "paced-traffic")]
        if len(waves) != 3:
            raise ValueError("Expected three paced waves")
        return [pilot, *waves]
    if len(args) == 2 and args[0] in ROWS and args[1] in TASKS:
        return [[assignment("one", *args)]]
    raise SystemExit(f"Use fleet, tool-check or ROW TASK. Rows {ROWS}, tasks {tuple(TASKS)}")


def qualify(waves, out, key):
    from routes import credentials as login
    jobs = {job["row"]: job for wave in waves for job in wave}
    refs, proofs = {}, {}
    for row, job in jobs.items():
        expected = assignment("check", row, job["task"])
        if any(expected[k] != job[k] for k in ("model", "harness")):
            raise ValueError("Unexpected model or agent")
        refs[row] = os.environ["ROUTER_FREE_SECRET"] if row in FREE else login(row)
    accounts = [ref["account"] for ref in refs.values() if isinstance(ref, dict)]
    if len(set(accounts)) != len(accounts):
        raise ValueError("Use two distinct ChatGPT logins")
    for row, job in jobs.items():
        check = assignment("check", row, job["task"])
        path = out / f"probe-{row}.json"
        result = worker(check, refs[row], None, path, Start(1, 1, 90), key, 1)
        turns = result["turns"]
        if (result.get("error") or not turns or not turns[0].get("execution")
                or (turns[0]["output"] or "").strip() != "7429"
                or result.get("cleanup", {}).get("state") != "deleted"):
            raise RuntimeError(f"Billing probe failed for {row}")
        proofs[row] = path.name
    return refs, proofs


def main(args):
    waves = plan(args)
    out = Path(f"decisions-{time.time_ns()}")
    out.mkdir(mode=0o700)
    key = os.environ["TANGLE_API_KEY"]
    refs, proofs = qualify(waves, out, key)
    for i, jobs in enumerate(waves):
        run(jobs, refs, proofs, out, key, width=3)
        rows = [json.loads((out / (j["id"] + ".json")).read_text()) for j in jobs]
        if any(r.get("error") or r["cleanup"]["state"] != "deleted" for r in rows):
            raise RuntimeError(f"Check the assignment receipts in {out}")
        if i == 0 and args == ["fleet"]:
            result = decision(rows, fixtures())
            store(out / "calibration.json", result)
            if not all(t["passed"] for t in result.values()):
                raise RuntimeError("Insufficient headroom to start the fleet")
    print(out)


if __name__ == "__main__":
    main(sys.argv[1:])
