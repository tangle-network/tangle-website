"""Verify this snapshot with Python 3.11+ and no credentials or third-party dependencies."""
import hashlib
import json
import sys
from collections import Counter
from datetime import datetime
from pathlib import Path

from bounds import bounds
from calibration import calibrate
from grade import grade
from summarize import NAMES, read, summarize
from workload import ROOT, TASKS, prompt


def sha(data):
    return hashlib.sha256(data).hexdigest()


def audit(data_dir):
    assert __debug__, "Run without -O so all assertions are evaluated"
    def load(path):
        return json.loads((data_dir / path).read_text())

    snapshot = load("../harness-benchmark.json")
    snapshot.pop("climb", None)  # The second study has its own records and audit.
    billing = load("billing.json")
    replay = load("replay.json")
    records, usage = read(data_dir)
    assignments = {r["id"]: r for r in records if r["phase"] == "benchmark"}
    assert len({r["id"] for r in records}) == len(records)
    assert len({r["sandbox"] for r in records if "sandbox" in r}) == sum("sandbox" in r for r in records)
    assert billing["router_spend"]["totals"]["chargedUsd"] == 0
    assert all(m.endswith(":free") for m in billing["free_allowlist"])
    free = {r["model"] for r in billing["router_checks"] if r.get("pass") and r["usage"]["cost"] == 0}
    assert not usage["unavailable"]
    assert usage["group_by"] == "sandbox"
    assert replay["isolated"] == "isolated" and replay["cleanup"]["state"] == "deleted"
    assert replay["sandbox"] not in {r.get("sandbox") for r in records}
    assert replay["mismatches"] == []
    ordered, refused, retried = [], set(), set()
    for wave in load("manifests.json"):
        assert wave["workers"] == len(wave["assignments"]) and wave["rounds"] == 4
        for name in ("workload.py", "tasks.json", "inputs.py", "grade.py"):
            assert sha((ROOT / name).read_bytes()) == wave["sources"][name]
        for key in wave["assignments"]:
            r = assignments[key]
            ordered.append(key)
            assert r["wave"] == wave["label"] and r["start"] >= wave["start"]
            assert r["probe"] == wave["probes"][r["row"]]
            if "retry_of" in r:
                parent = r["retry_of"]
                assert parent in refused and parent not in retried
                assert assignments[parent]["end"] <= r["start"]
                assert all(assignments[parent][k] == r[k] for k in ("task", "row", "model", "harness"))
                retried.add(parent)
            if "sandbox" not in r:
                assert r.get("error") and r["turns"] == []
                refused.add(key)
    assert list(assignments) == ordered and refused == retried

    calibrate()
    minima = bounds()
    expected, supplied, excluded = {}, [], set()
    counts, executions = Counter(), set()
    for key, r in sorted(assignments.items()):
        if key in refused:
            continue
        sid, h, task = r["sandbox"], r["harness"], r["task"]
        counts[h, task] += 1
        assert r["grant"] and r["issued"] == "created"
        assert r["repository"] == "b921b15c282e16d958b4c4d0c2120d5161420e2a"
        assert r["cleanup"]["id"] == sid and r["cleanup"]["state"] == "deleted"
        assert r["start"] <= r["ready"] <= r["initialized"] <= r["released"] <= r["end"]
        bill = sum(b["cost_usd"] for b in usage["sandbox_rows"][sid])
        assert 0 < bill <= r["max_spend_usd"] <= 0.25
        check = billing["probes"][r["probe"]]
        assert check["row"] == r["row"] and check["requested_model"] == r["model"]
        assert check["ended"] < r["start"] and check["cleanup"]["state"] == "deleted"
        assert check["file_verified"] and check["granted_only_requested"]
        if h == "codex":
            assert check["route"] == "chatgpt-plan" and check["credential_source"] == "subscription"
            assert check["auth_format"] == "cliAuth.bundle"
        else:
            assert check["route"] == "router-free" and r["model"] in free
            assert r["model"] in billing["free_allowlist"]
            assert any(e.get("effective", {}).get("model") == r["model"] for e in check["events"])
        assert [t["round"] for t in r["turns"]] == [1, 2, 3, 4]
        previous = None
        for t in r["turns"]:
            ref = f"{key}/{t['round']}"
            assert t["prompt"] == prompt(task, t["round"], previous), ref
            assert t["backend"] == h and t["effective"]["model"] == r["model"], ref
            assert t["execution"] not in executions
            executions.add(t["execution"])
            assert (previous or {}).get("finished", r["released"]) <= t["started"]
            assert t["started"] <= t["admitted"] <= t["finished"] <= r["end"], ref
            elapsed = datetime.fromisoformat(t["finished"]) - datetime.fromisoformat(t["started"])
            assert t["seconds"] == round(elapsed.total_seconds(), 3)
            assert bool(t["events"].get("compute.cost")) == (t["cost_usd"] is not None)
            previous = t
            if t.get("withheld"):
                assert t["score"] is None and len(t["sha256"]) == 64 and "output" not in t
                excluded.add(ref)
                continue
            raw = t.get("output")
            if raw is not None:
                assert sha(raw.encode()) == t["sha256"], ref
            assert grade(task, raw) == (t["score"], t["reason"]), ref
            expected[ref] = t["score"]
            supplied.append([task, raw])
    for h in NAMES:
        assert len({counts[h, k] for k in TASKS}) == 1 and counts[h, "tour"] > 0
    for task, lower in minima.items():
        assert min(t["score"] for r in assignments.values() if r["task"] == task
                   for t in r["turns"] if t["score"] is not None) == lower
    payload = json.dumps(supplied, ensure_ascii=False, separators=(",", ":")).encode()
    assert replay["input_sha256"] == sha(payload)
    assert replay["grades"] == expected and set(replay["withheld"]) == excluded
    assert replay["scored"] == sum(v is not None for v in expected.values())
    rebuilt, summary = summarize(records, usage, snapshot["source"], minima)
    assert rebuilt == snapshot and summary == load("summary.json")
    print(json.dumps(dict(**rebuilt["fleet"], rounds=len(executions), scored=summary["scored"],
                          rechecked=replay["scored"], paired=summary["overall"]["paired"],
                          raw_sha256=sha((data_dir / "records.jsonl").read_bytes()))))


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Run Python without -O")
    audit(Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT.parent.parent / "src/data/harness-benchmark")
