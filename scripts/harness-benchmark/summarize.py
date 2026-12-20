"""Project the public data and paired outcomes from the append-only assignment records."""
import argparse
import json
from collections import Counter
from datetime import datetime
from decimal import Decimal
from pathlib import Path

from workload import TASKS, prompt

NAMES = {
    "codex": "Codex", "opencode": "OpenCode", "pi": "Pi", "prime": "Prime Agent",
    "hermes": "Hermes", "nanocode": "NanoCode", "openclaw": "OpenClaw",
    "factory-droids": "Factory Droid", "grok": "Grok",
}


def overlap(rows):
    # Half-open intervals, with ends ordered before starts at equal timestamps.
    events = []
    for row in rows:
        for turn in row["turns"]:
            if "admitted" not in turn:
                continue
            end = min(turn.get(k, turn["finished"]) for k in ("submitted", "done"))
            if turn["admitted"] < end:
                events.extend([(turn["admitted"], 1), (end, -1)])
    depth = peak = 0
    at = None
    for when, change in sorted(events):
        depth += change
        if depth > peak:
            peak, at = depth, when
    return peak, at


def outcomes(rows, minima):
    scores = [[t["score"] for t in r["turns"]] for r in rows]
    pairs = [(s[0], s[3]) for s in scores if len(s) == 4 and None not in (s[0], s[3])]
    optimal = [s for r, s in zip(rows, scores)
               if r["task"] in minima and s[0] == minima[r["task"]]]
    return dict(
        agents=len(rows),
        optimal_first=len(optimal),
        paired_optimal_first=sum(len(s) == 4 and s[3] is not None for s in optimal),
        scored_by_round=[sum(len(s) > n and s[n] is not None for s in scores)
                                           for n in range(4)],
        scored_all_four=sum(len(s) == 4 and None not in s for s in scores),
        paired=len(pairs), improved=sum(a > b for a, b in pairs),
        tied=sum(a == b for a, b in pairs), regressed=sum(a < b for a, b in pairs),
        unpaired=len(rows) - len(pairs),
        any_later_improvement=sum(s[0] is not None and any(x is not None and x < s[0]
                                                           for x in s[1:]) for s in scores),
    )


def summarize(records, usage, source, minima=None):
    minima = minima or {}
    assigned = [r for r in records if r["phase"] == "benchmark"]
    workers = [r for r in assigned if any("execution" in t for t in r["turns"])]
    workers.sort(key=lambda r: (r["start"], r["id"]))
    peak, at = overlap(workers)
    begin = min(r["start"] for r in assigned)
    end = max(r["end"] for r in assigned)
    seconds = (datetime.fromisoformat(end) - datetime.fromisoformat(begin)).total_seconds()
    cost = sum(Decimal(str(part["cost_usd"])) for r in assigned if r.get("sandbox")
               for part in usage["sandbox_rows"][r["sandbox"]])
    tasks = [dict(id=k, title=t["title"], prompt=prompt(k, 1, None),
                  scorer="scripts/harness-benchmark/" + t["scorer"]) for k, t in TASKS.items()]
    agents, runs = [], []
    for h, name in NAMES.items():
        models = {r["model"] for r in workers if r["harness"] == h}
        if not models:
            continue
        model, = models
        billing = "ChatGPT plan" if h == "codex" else "Tangle Router :free"
        agents.append(dict(id=h, name=name, harness=h, model=model, billing=billing))
    misses = Counter()
    for row in workers:
        for t in row["turns"]:
            runs.append(dict(task=row["task"], agent=row["harness"], round=t["round"],
                             score=t["score"], sandbox=row["sandbox"], region=row["region"],
                             seconds=t["seconds"], cost_usd=t["cost_usd"]))
            if t["score"] is None:
                why = t["reason"]
                if why == "No submission":
                    why = t.get("end_reason") or "stream ended without a terminal event"
                misses[why] += 1
    public = dict(tasks=tasks, agents=agents, runs=runs, fleet=dict(
        agents=len(workers), concurrent_peak=peak, wall_seconds=round(seconds, 3),
        compute_usd=float(cost)), measured=end, source=source)
    summary = dict(start=begin, end=end, peak_at=at, requests=len(assigned),
                   with_sandbox=sum("sandbox" in r for r in assigned),
                   rounds=len(runs), executions=sum("execution" in t for r in workers for t in r["turns"]),
                   scored=sum(t["score"] is not None for t in runs), unscored=dict(misses),
                   metered_rounds=sum(t["cost_usd"] is not None for t in runs),
                   prompt_compute_usd=float(sum(Decimal(str(t["cost_usd"])) for t in runs
                                                if t["cost_usd"] is not None)),
                   missing_terminal=sum(not t.get("done") for r in workers for t in r["turns"]),
                   proven_minima=minima, overall=outcomes(workers, minima),
                   waves={}, by_task={}, by_agent={})
    for wave in dict.fromkeys(r["wave"] for r in assigned):
        jobs = [r for r in assigned if r["wave"] == wave]
        started = [r for r in workers if r["wave"] == wave]
        count, when = overlap(started)
        summary["waves"][wave] = dict(assignments=len(jobs), agents=len(started),
            concurrent_peak=count, peak_at=when, start=min(r["start"] for r in jobs),
            end=max(r["end"] for r in jobs),
            scored=sum(t["score"] is not None for r in started for t in r["turns"]))
    for k in TASKS:
        summary["by_task"][k] = outcomes([r for r in workers if r["task"] == k], minima)
    for a in agents:
        group = [r for r in workers if r["harness"] == a["id"]]
        summary["by_agent"][a["id"]] = dict(**outcomes(group, minima), tasks={
            k: outcomes([r for r in group if r["task"] == k], minima) for k in TASKS})
    return public, summary


def read(folder):
    return ([json.loads(line) for line in (folder / "records.jsonl").read_text().splitlines()],
            json.loads((folder / "usage.json").read_text()))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    parser.add_argument("source", help="Permanent URL of records.jsonl")
    args = parser.parse_args()
    from bounds import bounds

    records, usage = read(args.directory)
    minima = bounds()
    for task, lower in minima.items():
        values = [t["score"] for r in records if r["phase"] == "benchmark" and r["task"] == task
                  for t in r["turns"] if t["score"] is not None]
        if min(values) != lower:
            raise ValueError(f"Unmatched bound for {task}")
    data, report = summarize(records, usage, args.source, minima)
    for name, doc in (("harness-benchmark.json", data), ("summary.json", report)):
        Path(name).write_text(json.dumps(doc, ensure_ascii=False, indent=2) + "\n")
    print(json.dumps(data["fleet"]), json.dumps(report["overall"]))
