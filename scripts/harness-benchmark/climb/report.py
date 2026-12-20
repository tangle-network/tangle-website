"""Rebuild both public views from the archived journal and usage receipts."""
import argparse
import csv
import json
from pathlib import Path

from diagnostics import diagnostics
from experiment import DATA, ROUNDS
from results import paced_wave, project


def load(path):
    return json.loads(path.read_text())


def read_lines(path):
    return [json.loads(line) for line in path.read_text().splitlines()]


def build(folder, source):
    records = read_lines(folder / "records.jsonl")
    view, summary = project(records, load(folder / "usage.json"), load(folder / "calibration.json"), source)
    summary["diagnostics"] = diagnostics(read_lines(folder.parent / "records.jsonl"), records)
    return view, summary


def compact(value):
    return json.dumps(value, separators=(",", ":"), ensure_ascii=False, allow_nan=False)


def render(original, study):
    # Keep the first report's original indentation and put each new record on one line.
    first = original.split(',\n  "climb": {\n', 1)[0] if ',\n  "climb": {\n' in original else original.rstrip()[:-1].rstrip()
    fields = []
    for name, value in study.items():
        text = ("[\n      " + ",\n      ".join(map(compact, value)) + "\n    ]"
                if isinstance(value, list) else compact(value))
        fields.append(f'    "{name}": ' + text)
    return first + ',\n  "climb": {\n' + ",\n".join(fields) + "\n  }\n}\n"


def write_tables(destination, study, summary):
    """Export one row per worker, plus one row per harness and task in each comparison."""
    fields = ("id", "sandbox", "wave", "agent", "task", "region", "first", "best", "rounds_to_best",
              "improved", "last", "seconds", "compute_usd")
    with (destination / "climb-runs.csv").open("w", newline="") as f:
        out = csv.writer(f)
        out.writerow([*fields, "paced", "concurrent_round", "new_highs", *[f"r{i}" for i in range(1, ROUNDS + 1)]])
        for r in study["trajectories"]:
            paced = paced_wave(r["wave"])
            overlap = summary["concurrent_workers"][r["task"]].get(r["id"])
            highs = r["new_best_rounds"]
            out.writerow([*(r[k] for k in fields), paced, overlap, None if highs is None else len(highs), *r["scores"]])
    fields = ("agent", "task", "assigned", "scored", "all_six", "comparable", "median_first",
              "median_best", "median_rounds_to_best", "median_gain", "improved", "improved_share_all",
              "improved_share_comparable", "paired", "final_improved", "final_tied", "final_regressed",
              "missing_endpoint", "adjacent_pairs", "adjacent_regressions")
    with (destination / "climb-by-agent.csv").open("w", newline="") as f:
        out = csv.writer(f)
        out.writerow(["cohort", *fields])
        for name, key in (("all", "by_agent_task"), ("paced", "paced_by_agent_task")):
            for cell in summary[key]:
                out.writerow([name, *(cell[k] for k in fields)])


def write(folder, destination, source=None, tables=False):
    snapshot = folder.parent.parent / "harness-benchmark.json"
    if not source:
        source = load(snapshot)["climb"]["source"]
    study, summary = build(folder, source)
    destination.mkdir(exist_ok=True, parents=True)
    page = render(snapshot.read_text(), study)
    old = load(snapshot)
    old.pop("climb", None)
    if json.loads(page) != dict(old, climb=study):
        raise ValueError("Projection changed the earlier report")
    (destination / "harness-benchmark.json").write_text(page)
    (destination / "summary.json").write_text(json.dumps(summary, indent=2, allow_nan=False) + "\n")
    if tables:
        write_tables(destination, study, summary)
    print(compact(summary["all_attempts"]["overall"]))
    print(compact(study["fleet"]))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("output", type=Path)
    parser.add_argument("--data", type=Path, default=DATA)
    parser.add_argument("--source")
    parser.add_argument("--csv", action="store_true", help="also write worker and per-task tables")
    args = parser.parse_args()
    write(args.data, args.output, args.source, args.csv)
