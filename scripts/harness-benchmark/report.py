"""Read one live SDK journal and settle its sandbox IDs against Tangle usage."""
import json
import os
import sys
from collections import defaultdict
from pathlib import Path

from tangle_sandbox import Sandbox

from campaign import store
from collect import REPO, now
from summarize import summarize
from workload import ROOT


def assignments(directory):
    waves = json.loads((ROOT.parent.parent / "src/data/harness-benchmark/manifests.json").read_text())
    names = {key: wave["label"] for wave in waves for key in wave["assignments"]}
    for path in sorted(directory.glob("*.json")):
        if path.name.startswith("probe-"):
            continue
        record = json.loads(path.read_text())
        if path.stem != record["id"] or "end" not in record:
            raise ValueError(f"Unfinished assignment {path.stem}")
        if record.get("sandbox") and record["cleanup"].get("state") != "deleted":
            raise ValueError(f"Check cleanup for {record['sandbox']}")
        if record.get("turns") and record["repository"] != REPO:
            raise ValueError(f"Unexpected repository in {path.stem}")
        yield dict(**record, phase="benchmark", wave=names.get(path.stem, "single"))


def settle(api, rows):
    ids = {r["sandbox"] for r in rows if r.get("sandbox")}
    if not ids or not any(t.get("execution") for r in rows for t in r["turns"]):
        raise ValueError("No admitted executions")
    start, end = min(r["start"] for r in rows), max(r["end"] for r in rows)
    usage = api.usage(group_by="sandbox", granularity="hour", since=start, until=end)
    buckets = defaultdict(list)
    for part in usage.breakdown.rows:
        if part.sandbox_id in ids:
            buckets[part.sandbox_id].append({
                "from": part.start.isoformat(), "to": part.end.isoformat(),
                "cost_usd": part.cost_usd, "compute_seconds": part.compute_seconds,
            })
    if ids != buckets.keys():
        raise RuntimeError("Usage is incomplete. Retry this report after the ledger updates.")
    return dict(checked=now(), group_by="sandbox", granularity="hour",
                source="Sandbox.usage", sandbox_rows=buckets, unavailable=[])


def report(api, directory):
    rows = list(assignments(directory))
    usage = settle(api, rows)
    output = directory / "report"
    output.mkdir(mode=0o700, exist_ok=True)
    records = output / "records.jsonl"
    records.write_text("".join(json.dumps(r, separators=(",", ":")) + "\n" for r in rows))
    store(output / "usage.json", usage)
    reference = ROOT.parent.parent / "src/data/harness-benchmark/summary.json"
    minima = json.loads(reference.read_text())["proven_minima"]
    data, results = summarize(rows, usage, records.name, minima)
    store(output / "harness-benchmark.json", data)
    store(output / "summary.json", results)
    print(output, data["fleet"], results["scored"], "numeric scores")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("Pass the dispatch directory from one SDK run")
    key = os.environ["TANGLE_API_KEY"]
    with Sandbox(api_key=key, base_url="https://sandbox.tangle.tools") as client:
        report(client, Path(sys.argv[1]))
