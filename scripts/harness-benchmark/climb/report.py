"""Rebuild both public views from the archived journal and usage receipts."""
import argparse
import json
from pathlib import Path

from diagnostics import diagnostics
from experiment import DATA
from results import project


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


def write(folder, destination, source=None):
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
    print(compact(summary["all_attempts"]["overall"]))
    print(compact(study["fleet"]))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("output", type=Path)
    parser.add_argument("--data", type=Path, default=DATA)
    parser.add_argument("--source")
    args = parser.parse_args()
    write(args.data, args.output, args.source)
