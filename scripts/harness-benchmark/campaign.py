"""Provision the fleet, release ready workers together, journal each turn, retire by ID."""
import json
import re
import threading
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

from tangle_sandbox import Sandbox, SandboxError

from collect import MODEL, PLAN, backend, create, initialize, measure, now
from workload import TASKS

FREE = ("opencode", "pi", "prime", "hermes", "nanocode", "openclaw", "factory-droids", "grok")
NAMES = {"codex": "Codex", "opencode": "OpenCode", "pi": "Pi", "prime": "Prime Agent",
         "hermes": "Hermes", "nanocode": "NanoCode", "openclaw": "OpenClaw",
         "factory-droids": "Factory Droid", "grok": "Grok"}


def assignment(label, row, task):
    harness = "codex" if row.startswith("codex-") else row
    return dict(id=f"{label}-{row}-{task}", row=row, harness=harness,
                task=task, model=PLAN if harness == "codex" else MODEL)


def matrix(label="main", copies=8):
    rows = []
    for i in range(copies):
        for k, task in enumerate(TASKS):
            for prefix in ("codex-a", "codex-b"):
                rows.append(assignment(f"{label}{i:02}", prefix, task))
            if i < len(FREE):
                rows.append(assignment(f"{label}{i:02}", FREE[(i + k) % len(FREE)], task))
    return rows


def clean(value):
    pattern = (r"sk-[\w-]{5,}|ACCT_\w+|[\w.-]+@[\w.-]+|/Users/[^/]+|/home/[^/]+|"
               r"codex-[a-f0-9]{16,}|[\w.+=/-]{50,}|key_[\w-]+|user_[\w-]+")
    return re.sub(pattern, "[omitted]", str(value))[:450]


def store(path, record):
    temp = path.with_suffix(".part")
    temp.write_text(json.dumps(record, ensure_ascii=False, indent=2) + "\n")
    temp.replace(path)


def retire(client, sid):
    log = {"id": sid}
    for attempt in range(4):
        try:
            box = client.get(sid)
            if not box or box.id != sid:
                raise RuntimeError("Cannot confirm this sandbox")
            if box.status.value != "deleted":
                box.delete()
                log["delete_accepted"] = now()
                box = client.get(sid)
            if box and box.id == sid:
                log.update(state=box.status.value, checked=now())
                if log["state"] == "deleted":
                    break
        except Exception as exc:
            log.setdefault("retries", []).append(clean(exc))
        time.sleep(1 + attempt)
    return log


class Start:
    def __init__(self, size, width, staging_seconds):
        self.admission = threading.Semaphore(width)
        self.deadline = time.monotonic() + staging_seconds
        self.barrier = threading.Barrier(size)

    def open(self):
        try:
            self.barrier.wait(max(0, self.deadline - time.monotonic()))
        except threading.BrokenBarrierError:
            pass


# A refused create has no sandbox or model turn. Never replay an admitted turn.
RETRY_CREATE = {"CAPACITY_EXHAUSTED", "SPEND_CAP_UNAVAILABLE", "HOST_PRESSURE",
                "HOST_AGENT_RESTARTING", "PLACEMENT_WARMING", "RATE_LIMITED"}


def admit(client, job, ref, row, save, gate):
    for attempt in range(15):
        with gate.admission:
            try:
                return create(client, job, ref, row, save)
            except SandboxError as exc:
                if (exc.code not in RETRY_CREATE or exc.capacity_hold is not None or
                        row.get("sandbox") or client.created_ids or attempt == 14):
                    raise
                pause = max(2 ** min(attempt + 1, 5), (exc.retry_after_ms or 0) / 1000)
                if time.monotonic() + pause + 15 >= gate.deadline:
                    raise
                row.setdefault("refusals", []).append(dict(
                    requested=row["requested"], end=now(), key=row["create_key"],
                    code=exc.code, status=exc.status, wait_seconds=pause))
                save()
        time.sleep(pause)
    raise RuntimeError("No capacity before release")


def worker(job, reference, proof, directory, gate, api_key):
    path = directory / (job["id"] + ".json")
    if path.exists():
        raise FileExistsError(path.name)
    record = dict(**job, probe=proof, turns=[])
    save = lambda: store(path, record)
    client = Sandbox(api_key=api_key, base_url="https://sandbox.tangle.tools", timeout_ms=60000)
    box = watch = None
    joined = False
    try:
        box = admit(client, job, reference, record, save, gate)
        with gate.admission:
            if not record["grant"]:
                raise RuntimeError("Sandbox did not confirm the exact named secret grant")
            record["repository"] = initialize(box)
            record["initialized"] = now()
            try:
                watch = box.watch_dir("/home/agent")
                record["watch"] = True
            except Exception as exc:
                record["watch_error"] = clean(exc)
            save()
        routing = None
        if job["harness"] in ("factory-droids", "grok"):
            routing = backend(job["harness"], reference)[1]
        record["turn_override"] = routing is not None
        joined = True
        gate.open()
        record["released"] = now()
        save()
        last = None
        for n in range(1, 5):
            last = measure(box, job["task"], n, last, clean, watch, routing)
            record["turns"].append(last)
            save()
    except Exception as exc:
        record.update(error=clean(exc), error_type=type(exc).__name__,
                      error_status=getattr(exc, "status", None),
                      error_code=clean(getattr(exc, "code", "unknown")))
        save()
    finally:
        if watch:
            try:
                watch.stop()
            except Exception as exc:
                record["watch_stop_error"] = clean(exc)
        if record.get("sandbox"):
            record["cleanup"] = retire(client, record["sandbox"])
        for sid in client.created_ids:
            if sid != record.get("sandbox"):
                record.setdefault("additional_cleanup", []).append(retire(client, sid))
        record["end"] = now()
        save()
        client.close()
        if not joined:
            gate.open()
    return record


def run(jobs, references, proofs, directory, api_key, width=10, staging_seconds=240):
    directory = Path(directory)
    directory.mkdir(parents=True, exist_ok=True)
    pending = [job["id"] for job in jobs]
    if not jobs or len(set(pending)) != len(jobs):
        raise ValueError("The manifest must contain distinct assignments")
    if any((directory / f"{name}.json").exists() for name in pending):
        raise FileExistsError("This campaign has already started")
    for job in jobs:
        if not references.get(job["row"]) or not proofs.get(job["row"]):
            raise ValueError("Missing billing proof")
    gate = Start(len(jobs), width, staging_seconds)
    with ThreadPoolExecutor(len(jobs)) as pool:
        tasks = [pool.submit(worker, job, references[job["row"]], proofs[job["row"]],
                             directory, gate, api_key) for job in jobs]
        for future in as_completed(tasks):
            row = future.result()
            print(row["id"], row.get("error_code", row.get("sandbox")),
                  [t["score"] for t in row["turns"]], row.get("cleanup", {}).get("state"),
                  flush=True)
