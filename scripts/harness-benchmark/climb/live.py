"""Network-only controller. Each job keeps a workspace for its full trajectory."""
import sys
import time
from collections import Counter
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime
from threading import Lock

from tangle_sandbox import ExecOptions, PromptOptions, Sandbox, SandboxError
from tangle_sandbox.errors import parse_error_response

from experiment import INIT, INSTRUCTIONS, ROOT, ROUNDS, SECONDS, TASKS, digest, prompt
from objectives import LIMIT, grade

sys.path.insert(0, str(ROOT.parent))
from campaign import RETRY_CREATE, Start, clean, retire, store
from collect import MODEL, PLAN, backend, now, region

URL = "https://sandbox.tangle.tools"
CAP = 0.08
TTL = 2400
COMMIT = "5d862346205489d5e56367b75b5b15086a561da3"
FREE = ("opencode", "pi", "prime", "hermes", "nanocode", "openclaw", "factory-droids",
        "grok", "exo", "acp", "kimi-code", "claude-code")
ROWS = ("codex-a", "codex-b", *FREE)
OVERRIDE = {"factory-droids", "grok", "exo", "acp", "kimi-code", "claude-code"}
RAW = {"nanocode", "grok", "exo"}
RECEIPT = "Run one shell command: echo 7429 > /home/agent/receipt.txt\nStop."


class Dispatch(Start):
    """Release the first turn together. Spread later requests over the runtime quota window."""
    def __init__(self, size, width, staging_seconds):
        super().__init__(size, width, staging_seconds)
        self.lock = Lock()
        self.next_at = 0.0

    def follow_up(self):
        with self.lock:
            due = max(self.next_at, time.monotonic())
            self.next_at = due + 0.5
        time.sleep(max(0, due - time.monotonic()))


def assignment(label, row, task):
    if row not in ROWS or task not in TASKS:
        raise ValueError((row, task))
    h = row if row in FREE else "codex"
    return dict(id=f"{label}-{row}-{task}", row=row, harness=h, task=task,
                model=MODEL if row in FREE else PLAN)


def route(job, reference):
    h = job["harness"]
    if job["row"] not in ROWS or job["model"] != (PLAN if h == "codex" else MODEL):
        raise ValueError("Unrecognized model route")
    if h == "exo":
        # Exo requires the same wire format as NanoCode on this SDK.
        names, cfg = backend("nanocode", reference)
        cfg.profile["harness"] = h
        return names, cfg
    return backend(h, reference)


def provision(api, job, names, cfg, save):
    key = "music-" + job["id"] + "-" + str(time.time_ns())
    job.update(requested=now(), create_key=key, max_spend_usd=CAP, max_lifetime_seconds=TTL)
    save()
    name = "music-" + job["id"]
    if job["harness"] in RAW:
        # These three server types predate support in the Python SDK's enum.
        body = dict(name=name, secrets=names, maxSpendUsd=CAP, maxLifetimeSeconds=TTL,
                    ephemeral=True, idempotencyKey=key, backend=dict(
                        type=job["harness"], profile=cfg.profile, model=cfg.model_wire()))
        r = api.fetch("POST", "/v1/sandboxes", json=body, headers={"Idempotency-Key": key})
        if not r.is_success:
            raise parse_error_response(r.status_code, r.text, r.headers)
        data = r.json()
        job.update(sandbox=data["id"])
        save()
        receipt = data["createReceipt"]
        job.update(issued=receipt["outcome"], grant=receipt.get("injectedSecrets") == names)
        box = api.get(data["id"])
    else:
        box = api.create(name=name, secrets=names, backend=cfg, max_spend_usd=CAP,
                         max_lifetime_seconds=TTL, ephemeral=True, idempotency_key=key)
        job["sandbox"] = box.id
        save()
        job.update(issued=box.create_receipt.outcome, grant=box.create_receipt.injected_secrets == names)
    if box.id != job["sandbox"] or not job["grant"]:
        raise RuntimeError("Unexpected sandbox or named secret grant")
    job.update(ready=now(), region=region(box.id))
    save()
    return box


def admit(api, job, names, cfg, gate, save):
    for attempt in range(18):
        with gate.admission:
            try:
                return provision(api, job, names, cfg, save)
            except SandboxError as exc:
                if (exc.code not in RETRY_CREATE or exc.capacity_hold is not None
                        or job.get("sandbox") or api.created_ids or attempt == 17):
                    raise
                pause = max(2 ** min(attempt + 1, 5), (exc.retry_after_ms or 0) / 1000)
                if time.monotonic() + pause + 10 >= gate.deadline:
                    raise
                job.setdefault("refusals", []).append(dict(
                    requested=job["requested"], end=now(), key=job["create_key"],
                    code=exc.code, status=exc.status, wait_seconds=pause))
                save()
        time.sleep(pause)


def initialize(box):
    r = box.exec(INIT)
    expected = [COMMIT, "README.md", digest(INSTRUCTIONS.encode()) + "  README.md"]
    if r.exit_code or r.stdout.splitlines() != expected:
        raise RuntimeError("Workspace does not match the pinned input")
    return COMMIT


def observe(box, turn, cfg, seconds):
    counts = Counter()
    opts = PromptOptions(session_id=turn["session"], backend=cfg,
                         timeout_ms=seconds * 1000, meter_compute=True)
    try:
        for event in box.stream_prompt(turn["prompt"], opts):
            d = event.data
            counts[event.type] += 1
            if event.type == "execution.started":
                turn.update(execution=d["executionId"], admitted=now(), backend=d.get("backendType"))
                effective = d.get("effectiveBackend", {})
                turn["effective"] = {k: effective[k] for k in ("model", "provider", "type")
                                     if isinstance(effective.get(k), str)}
            if event.type == "warning" and "warning" not in turn:
                turn["warning"] = clean(d.get("message", d.get("code", "unknown")))[:170]
            if event.type == "error":
                turn["terminal_error"] = clean(d.get("message", "unknown"))
            if event.type == "done":
                turn.update(done=now(), end_reason=clean(d.get("reason")))
            if isinstance(d.get("tokenUsage"), dict):
                turn["usage"] = {k: v for k, v in d["tokenUsage"].items()
                                 if isinstance(v, (float, int))}
            if event.type == "compute.cost":
                turn.update(cost_usd=d["computeCostUsd"], compute_ms=d["computeMs"],
                            rate_usd_per_hour=d["computeRateUsdPerHour"])
    except Exception as exc:
        if getattr(exc, "retry_after_ms", None):
            turn["retry_after_ms"] = exc.retry_after_ms
        turn.update(stream_error=clean(exc), stream_status=getattr(exc, "status", None),
                    stream_code=clean(getattr(exc, "code", type(exc).__name__)))
    finally:
        turn.update(events=dict(counts), finished=now())


def read_file(box, name):
    cmd = f"""cd /home/agent || exit 2
test -s {name} && test -f {name} && ! test -L {name} || exit 4
head -c {LIMIT + 1} {name}"""
    r = box.exec(cmd, ExecOptions(timeout_ms=8000))
    if r.exit_code not in (0, 4):
        raise RuntimeError(f"Read failed ({r.exit_code})")
    return (r.stdout or None) if r.exit_code == 0 else None


def capture(box, name, watch, future, turn, seconds):
    deadline = time.monotonic() + seconds + 1
    check = time.monotonic() + (8 if watch else 3)
    while not future.done() and time.monotonic() < deadline:
        changed = False
        if watch:
            try:
                changed = any(e.name.split("/")[-1] == name and e.type != "remove"
                              for e in watch.get_new_events())
            except Exception as exc:
                turn["watch_error"] = clean(exc)
                watch = None
        if changed or time.monotonic() >= check:
            check = time.monotonic() + (12 if watch else 6)
            try:
                raw = read_file(box, name)
                if raw is not None:
                    return raw
            except Exception as exc:
                turn.setdefault("read_retries", []).append(clean(exc))
                check = time.monotonic() + 1
        time.sleep(0.2)
    if future.done() and not turn.get("execution") and turn.get("stream_status") == 429:
        return None
    for attempt in range(6):
        try:
            return read_file(box, name)
        except Exception as exc:
            turn.setdefault("read_retries", []).append(clean(exc))
            if attempt < 5:
                time.sleep(max(2 ** attempt, (getattr(exc, "retry_after_ms", 0) or 0) / 1000))
    turn["read_error"] = "File unavailable after six final reads"
    return None


def attempt_turn(box, task, turns, watch, cfg, harness, probe, compose):
    n = len(turns) + 1
    seconds = 40 if probe else SECONDS
    name = "receipt.txt" if probe else f"r{n}.txt"
    message = RECEIPT if probe else compose(task, turns, harness)
    turn = dict(round=n, prompt=message, session=f"dispatch-{n}",
                started=now(), score=None, cost_usd=None, output=None)
    with ThreadPoolExecutor(1) as pool:
        future = pool.submit(observe, box, turn, cfg, seconds)
        raw = capture(box, name, watch, future, turn, seconds)
        if raw is not None:
            turn.update(submitted=now(), output=raw, sha256=digest(raw.encode()))
        if "execution" in turn and "done" not in turn:
            try:
                r = box.fetch("POST", f"/v1/sandboxes/{box.id}/runtime/agents/run/cancel",
                              json={"executionId": turn["execution"], "sessionId": turn["session"]},
                              timeout=10)
                turn["interrupt_http"] = r.status_code
            except Exception as exc:
                turn["interrupt_error"] = clean(exc)
        future.result()
    turn["seconds"] = round((datetime.fromisoformat(turn["finished"]) -
                             datetime.fromisoformat(turn["started"])).total_seconds(), 3)
    if not probe:
        turn["score"], turn["feedback"] = grade(task, raw)
        if turn.get("read_error"):
            turn["feedback"] = turn["read_error"]
    return turn


def measure(box, task, turns, watch, cfg, harness, probe=False, compose=prompt):
    refusals = []
    for attempt in range(4):
        t = attempt_turn(box, task, turns, watch, cfg, harness, probe, compose)
        if (t.get("execution") or t["events"] or t.get("output") is not None or
                t.get("stream_status") != 429 or t.get("stream_code") != "RATE_LIMIT_EXCEEDED"
                or attempt == 3):
            if refusals:
                t["refusals"] = refusals
            return t
        delay = max(10 * 2 ** attempt, t.get("retry_after_ms", 0) / 1000)
        refusals.append(dict(start=t["started"], end=t["finished"], code=t["stream_code"],
                             status=429, wait_seconds=delay))
        time.sleep(delay)


def worker(spec, ref, proof, path, gate, key, count):
    job = dict(**spec, probe=proof, start=now(), turns=[])
    save = lambda: store(path, job)
    api = Sandbox(api_key=key, base_url=URL, timeout_ms=60000)
    watch = None
    joined = False
    try:
        names, cfg = route(job, ref)
        box = admit(api, job, names, cfg, gate, save)
        with gate.admission:
            job["repository"] = initialize(box)
            job["initialized"] = now()
            try:
                watch = box.watch_dir("/home/agent")
                job["watch"] = True
            except Exception as exc:
                job["watch_error"] = clean(exc)
            save()
        job["turn_override"] = job["harness"] in OVERRIDE
        compose = prompt
        if spec.get("format") == "native":
            from tool_check import native_prompt
            compose = native_prompt
        joined = True
        gate.open()
        job["released"] = now()
        save()
        for index in range(count):
            if index:
                gate.follow_up()
            t = measure(box, job["task"], job["turns"], watch,
                        cfg if job["turn_override"] else None, job["harness"], probe=proof is None, compose=compose)
            job["turns"].append(t)
            save()
            if (t.get("execution") and (t.get("backend") != job["harness"] or
                                       t.get("effective", {}).get("model") != job["model"])):
                raise RuntimeError("Execution identity did not match requested route")
    except Exception as exc:
        job.update(error=clean(exc), error_type=type(exc).__name__,
                   error_status=getattr(exc, "status", None),
                   error_code=clean(getattr(exc, "code", "unknown")))
        save()
    finally:
        if watch:
            try:
                watch.stop()
            except Exception as exc:
                job["watch_stop_error"] = clean(exc)
        if job.get("sandbox"):
            job["cleanup"] = retire(api, job["sandbox"])
        for sid in api.created_ids:
            if sid != job.get("sandbox"):
                job.setdefault("additional_cleanup", []).append(retire(api, sid))
        job["end"] = now()
        save()
        api.close()
        if not joined:
            gate.open()
    return job


def run(jobs, refs, proofs, out, key, count=ROUNDS, width=2, staging_seconds=480):
    out.mkdir(exist_ok=True, parents=True)
    if not jobs or len({j["id"] for j in jobs}) != len(jobs):
        raise ValueError("Assignments must be distinct")
    for j in jobs:
        if not refs.get(j["row"]) or not proofs.get(j["row"]):
            raise ValueError("Missing billing proof")
        if (out / (j["id"] + ".json")).exists():
            raise FileExistsError(j["id"])
    gate = Dispatch(len(jobs), width, staging_seconds)
    with ThreadPoolExecutor(len(jobs)) as pool:
        tasks = [pool.submit(worker, j, refs[j["row"]], proofs[j["row"]],
                             out / (j["id"] + ".json"), gate, key, count) for j in jobs]
        for future in as_completed(tasks):
            row = future.result()
            print(row["id"], row.get("error_code", row.get("sandbox")),
                  [t["score"] for t in row["turns"]], row.get("cleanup", {}).get("state"),
                  flush=True)
