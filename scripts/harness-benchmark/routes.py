"""Use named sandbox secrets. Only the SDK sees the Sandbox API key."""
import json
import os
import time

from tangle_sandbox import PromptOptions

from campaign import FREE, assignment, clean, retire, store
from collect import PLAN, backend, create, now
from workload import ROOT, TASKS

ROWS = ("codex-a", "codex-b", *FREE)
CHECK = "Run exactly one shell command: printf 7429 > /home/agent/receipt.txt . Then answer only 7429."


def plan(args):
    if args == ["fleet"]:
        # Repeat the admitted assignments, not the capacity refusals before them.
        waves = {}
        path = ROOT.parent.parent / "src/data/harness-benchmark/records.jsonl"
        for line in path.read_text().splitlines():
            r = json.loads(line)
            if r["phase"] == "benchmark" and any(t.get("execution") for t in r["turns"]):
                j = {k: r[k] for k in ("id", "row", "harness", "model", "task")}
                waves.setdefault(r["wave"], []).append(j)
        return list(waves.values())
    if len(args) == 2 and args[0] in ROWS and args[1] in TASKS:
        return [[assignment("one", *args)]]
    raise SystemExit(f"Use fleet or ROW TASK. Rows {ROWS}, tasks {tuple(TASKS)}")


def credentials(row):
    if row in FREE:
        # This reference must point at a proxy restricted to free Router models.
        return os.environ["ROUTER_FREE_SECRET"]
    name = "CODEX_LOGIN_" + row[-1].upper()
    data = json.loads(os.environ[name])
    if data.get("format") != "bundle" or not data.get("account") or not data.get("secretEnv"):
        raise ValueError(f"{name} must reference a ChatGPT login stored in Sandbox")
    return {k: data[k] for k in ("account", "format", "secretEnv")}


def probe(api, job, ref, path):
    row = job["row"]
    spec = dict(job, id=f"check-{row}-{time.time_ns()}")
    report = dict(row=row, requested_model=job["model"], started=now(), prompt=CHECK,
                  route="router-free" if row in FREE else "chatgpt-plan")
    save = lambda: store(path, report)
    try:
        box = create(api, spec, ref, report, save)
        if not report["grant"] or box.exec("git init -q -b main").exit_code:
            raise RuntimeError("Could not verify the secret grant or initialize the repository")
        route = backend(row, ref)[1] if row in ("factory-droids", "grok") else None
        opts = PromptOptions(session_id="dispatch-1", meter_compute=True, timeout_ms=32000,
                             backend=route)
        for event in box.stream_prompt(CHECK, opts):
            if event.type == "execution.started":
                report["execution"] = event.data["executionId"]
                effective = event.data.get("effectiveBackend", {}).get("model")
                if isinstance(effective, str):
                    report["model"] = effective
            if event.type == "compute.cost":
                report["cost_usd"] = event.data["computeCostUsd"]
        report["file_verified"] = box.exec('test "$(cat receipt.txt 2>/dev/null)" = 7429').exit_code == 0
        if not report["file_verified"] or not report.get("execution"):
            raise RuntimeError("Probe failed to write its receipt")
        if report.get("model", None if row in FREE else PLAN) != job["model"]:
            raise RuntimeError("Probe did not confirm the requested model")
    except Exception as exc:
        report["error"] = clean(exc)
        raise RuntimeError(f"Failed billing check for {row}") from None
    finally:
        if "sandbox" in report:
            report["cleanup"] = retire(api, report["sandbox"])
        report["end"] = now()
        save()
    if report["cleanup"].get("state") != "deleted":
        raise RuntimeError("Billing check sandbox still present")
    return path.name


def qualify(api, waves, directory):
    refs, proofs = {}, {}
    for wave in waves:
        for j in wave:
            row = j["row"]
            if row not in ROWS or j["task"] not in TASKS:
                raise ValueError("Unknown row or task")
            expected = assignment("check", row, j["task"])
            if any(j[k] != expected[k] for k in ("model", "harness")):
                raise ValueError("Unrecognized route")
            if row not in refs:
                refs[row] = credentials(row)
    if len({ref["account"] for ref in refs.values() if isinstance(ref, dict)}) != sum(
            row.startswith("codex-") for row in refs):
        raise ValueError("Use two distinct ChatGPT plans for the fleet")
    for row, ref in refs.items():
        job = assignment("check", row, "schedule")
        proofs[row] = probe(api, job, ref, directory / f"probe-{row}.json")
    return refs, proofs
