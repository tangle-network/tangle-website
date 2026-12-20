"""Submit just the task names and decision files to a clean, isolated Node sandbox."""
import json
import os
import sys
import time
from pathlib import Path

from experiment import DATA, ROOT, digest


def inputs(rows):
    for row in rows:
        for t in row["turns"]:
            yield f"{row['id']}/{t['round']}", row["task"], t["output"]


def blind(rows):
    samples = [[task, raw] for _, task, raw in inputs(rows)]
    return json.dumps(samples, ensure_ascii=False, separators=(",", ":"))


def submissions(folder):
    def records(name):
        return [json.loads(line) for line in (folder / name).read_text().splitlines()]

    rows = records("records.jsonl")
    rows.extend(e["record"] for e in records("examples.jsonl") if e["kind"] == "example")
    for r in records("late.jsonl"):
        rows.append(dict(id="late-" + r["id"], task=r["task"], sandbox=r["sandbox"], turns=[r]))
    return rows


def replay(rows, target, api_key):
    from tangle_sandbox import Sandbox
    from live import CAP, URL, now, region, retire, store

    key = "rescore-" + str(time.time_ns())
    if target.exists():
        raise FileExistsError(target)
    payload = blind(rows)
    refs = [ref for ref, _, _ in inputs(rows)]
    if len(set(refs)) != len(refs):
        raise ValueError("Duplicate submission identifiers")
    sources = {name: (ROOT / name).read_text() for name in ("independent.mjs", "replay.mjs")}
    report = dict(start=now(), input_sha256=digest(payload.encode()), max_spend_usd=CAP,
                  sources={n: digest(s.encode()) for n, s in sources.items()})
    store(target, report)
    with Sandbox(api_key=api_key, base_url=URL, timeout_ms=90000) as api:
        box = api.create_isolated(name=key, ephemeral=True, max_spend_usd=CAP,
                                  max_lifetime_seconds=420, idempotency_key=key)
        try:
            report.update(sandbox=box.id, isolated=box.create_receipt.owner_context,
                          region=region(box.id))
            store(target, report)
            if report["isolated"] != "isolated" or any(box.id == r.get("sandbox") for r in rows):
                raise RuntimeError("Replay needs a fresh isolated sandbox")
            for name, code in sources.items():
                box.write(name, code)
            box.write("inputs.json", payload)
            proc = box.exec("node --version && node replay.mjs")
            if proc.exit_code != 0:
                raise RuntimeError(f"Node exited with {proc.exit_code}")
            result = json.loads(box.read("grades.json"))
            if result["sha256"] != report["input_sha256"] or len(result["grades"]) != len(refs):
                raise RuntimeError("Replay payload or length changed")
            actual = dict(zip(refs, result["grades"]))
            mismatches = []
            for r in rows:
                for t in r["turns"]:
                    ref = f"{r['id']}/{t['round']}"
                    score, feedback = actual[ref]
                    if score != t["score"] or (t["output"] is not None and feedback != t["feedback"]):
                        mismatches.append(ref)
            report.update(returned=now(), node=proc.stdout.strip(), mismatches=mismatches,
                          rows=len(refs), scored=sum(s is not None for s, _ in actual.values()),
                          grades=actual)
        finally:
            report.update(cleanup=retire(api, box.id), end=now())
            store(target, report)
    return report


if __name__ == "__main__":
    rows = submissions(Path(sys.argv[1]) if len(sys.argv) > 1 else DATA)
    target = Path(f"replay-{time.time_ns()}.json")
    r = replay(rows, target, os.environ["TANGLE_API_KEY"])
    print(target, r["rows"], "rounds,", r["scored"], "scores,", len(r["mismatches"]), "disagreements")
    if r["mismatches"] or r["cleanup"].get("state") != "deleted":
        raise SystemExit(1)
