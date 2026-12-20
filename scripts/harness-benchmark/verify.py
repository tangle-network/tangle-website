"""Re-score captured outputs in a new isolated sandbox with an independent JS implementation."""
import hashlib
import json
from pathlib import Path

from campaign import clean, retire, store
from collect import CAP, now, region
from workload import ROOT


def replay(client, records, destination):
    examples, refs, expected, unavailable = [], [], [], []
    for row in records:
        for turn in row["turns"]:
            key = f"{row['id']}/{turn['round']}"
            if turn.get("withheld"):
                unavailable.append(key)
                continue
            raw = turn.get("output")
            if raw is not None:
                assert hashlib.sha256(raw.encode()).hexdigest() == turn["sha256"]
            examples.append([row["task"], raw])
            refs.append(key)
            expected.append(turn["score"])
    payload = json.dumps(examples, ensure_ascii=False, separators=(",", ":"))
    digest = hashlib.sha256(payload.encode()).hexdigest()
    destination = Path(destination)
    if destination.exists():
        raise FileExistsError(destination)
    report = dict(kind="replay", started=now(), input_sha256=digest, max_spend_usd=CAP,
                  withheld=unavailable, submissions=sum(raw is not None for _, raw in examples))
    store(destination, report)
    box = client.create_isolated(max_spend_usd=CAP, max_lifetime_seconds=420, ephemeral=True)
    try:
        report.update(sandbox=box.id, region=region(box.id), isolated=box.create_receipt.owner_context)
        store(destination, report)
        assert box.id not in {row.get("sandbox") for row in records}
        assert report["isolated"] == "isolated"
        for file in ("score.mjs", "replay.mjs"):
            box.write(file, (ROOT / file).read_text())
        box.write("submissions.json", payload)
        result = box.exec("node --version && node replay.mjs")
        if result.exit_code:
            raise RuntimeError(clean(result.stderr))
        answer = json.loads(box.read("scores.json"))
        assert answer["sha256"] == digest
        actual = answer["results"]
        assert len(actual) == len(expected)
        mismatches = [ref for ref, a, b in zip(refs, expected, actual) if a != b]
        report.update(returned=now(), node=result.stdout.splitlines()[0],
                      grades=dict(zip(refs, actual)), scored=sum(x is not None for x in actual),
                      mismatches=mismatches)
    except Exception as exc:
        report["error"] = clean(exc)
        raise
    finally:
        report["cleanup"] = retire(client, box.id)
        report["ended"] = now()
        store(destination, report)
    return report


if __name__ == "__main__":
    import os
    import time
    from tangle_sandbox import Sandbox
    from summarize import read

    rows, _ = read(ROOT.parent.parent / "src/data/harness-benchmark")
    sample = [r for r in rows if r["phase"] == "benchmark" and r.get("sandbox")]
    sample.sort(key=lambda r: r["id"])
    path = Path(f"replay-{time.time_ns()}.json")
    key = os.environ["TANGLE_API_KEY"]
    with Sandbox(api_key=key, base_url="https://sandbox.tangle.tools") as api:
        receipt = replay(api, sample, path)
    print(path, receipt["scored"], "numeric scores,", len(receipt["mismatches"]), "disagreements")
    if receipt["mismatches"] or receipt["cleanup"].get("state") != "deleted":
        raise SystemExit(1)
