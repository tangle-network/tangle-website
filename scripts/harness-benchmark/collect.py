"""Capture one trajectory. All times are UTC, all grading is outside the agent's box."""
import hashlib
import re
import time
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone

from tangle_sandbox import (BackendConfig, CliAuthReference, ExecOptions, ModelRoutingConfig,
                            PromptOptions)

from grade import grade
from workload import INIT, prompt

MODEL = "scaledown/toolcall:free"
PLAN = "gpt-6.2-astra"
ROUTER = "https://router.tangle.tools/v1"
REPO = "b921b15c282e16d958b4c4d0c2120d5161420e2a"
PROFILE = {"name": "dispatch", "harness": "codex", "model": {
    "default": PLAN, "provider": "openai", "metadata": {"credentialSource": "subscription"}}}
CAP = 0.08
TTL = 1200


def now():
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def region(sid):
    if re.fullmatch("sandbox-[0-9a-f]+", sid):
        return "eu1"
    return sid.split("-")[-2]


def backend(harness, reference):
    if harness == "codex":
        if reference["format"] != "bundle":
            raise ValueError("Expected an access-only ChatGPT login bundle")
        auth = CliAuthReference(reference["account"], reference["secretEnv"], "bundle")
        return [auth.secret_env], BackendConfig(
            type=harness, profile=PROFILE, model=ModelRoutingConfig(cli_auth=auth))
    if not MODEL.endswith(":free"):
        raise ValueError("Only a free Router model may be used")
    profile = {"name": "dispatch", "harness": harness, "model": {"default": MODEL}}
    return [reference], BackendConfig(
        type=None if harness in ("nanocode", "grok") else harness, profile=profile,
        model=ModelRoutingConfig(model=MODEL, base_url=ROUTER, api_key_env=reference))


def create(client, spec, reference, record, save):
    harness = spec["harness"]
    names, config = backend(harness, reference)
    name = "dispatch-" + spec["id"]
    key = "dispatch-" + spec["id"] + "-" + str(time.time_ns())
    record.setdefault("start", now())
    record.update(max_spend_usd=CAP, max_lifetime_seconds=TTL, create_key=key, requested=now())
    save()
    if harness in ("nanocode", "grok"):
        # The server supports these agents ahead of Python's BackendType literal.
        body = dict(name=name, secrets=names, maxSpendUsd=CAP, maxLifetimeSeconds=TTL,
                    ephemeral=True, idempotencyKey=key,
                    backend=dict(type=harness, profile=config.profile, model=config.model_wire()))
        reply = client.fetch("POST", "/v1/sandboxes", json=body, headers={"Idempotency-Key": key})
        if not reply.is_success:
            from tangle_sandbox.errors import parse_error_response
            raise parse_error_response(reply.status_code, reply.text, reply.headers)
        data = reply.json()
        record["sandbox"] = data["id"]
        save()
        receipt = data["createReceipt"]
        record.update(issued=receipt["outcome"], grant=receipt.get("injectedSecrets") == names)
        box = client.get(data["id"])
    else:
        box = client.create(name=name, secrets=names, backend=config, max_spend_usd=CAP,
                            max_lifetime_seconds=TTL, ephemeral=True, idempotency_key=key)
        record["sandbox"] = box.id
        save()
        receipt = box.create_receipt
        record.update(issued=receipt.outcome, grant=receipt.injected_secrets == names)
    record.update(ready=now(), region=region(box.id))
    save()
    return box


def initialize(box):
    result = box.exec(INIT)
    if result.exit_code or result.stdout.splitlines() != [REPO, "inputs.py"]:
        raise RuntimeError("Worktree differs from the pinned input")
    return REPO


def observe(box, message, session, turn, clean, routing):
    counts = Counter()
    options = PromptOptions(session_id=session, timeout_ms=90000, meter_compute=True, backend=routing)
    try:
        for event in box.stream_prompt(message, options):
            d = event.data
            counts[event.type] += 1
            if event.type == "execution.started":
                turn.update(execution=d["executionId"], admitted=now(), backend=d.get("backendType"))
                effective = d.get("effectiveBackend", {})
                turn["effective"] = {k: effective[k] for k in ("model", "provider", "type")
                                     if isinstance(effective.get(k), str)}
            if event.type == "error":
                turn["terminal_error"] = clean(d.get("message", "unknown"))
            if event.type == "result":
                turn["result"] = True
            if event.type == "done":
                turn["done"] = now()
                turn["end_reason"] = clean(d.get("reason"))
            if isinstance(d.get("tokenUsage"), dict):
                turn["usage"] = {k: v for k, v in d["tokenUsage"].items()
                                 if isinstance(v, (float, int))}
            if event.type == "compute.cost":
                turn["cost_usd"] = d["computeCostUsd"]
                turn["compute_ms"] = d["computeMs"]
                turn["rate_usd_per_hour"] = d["computeRateUsdPerHour"]
    except Exception as exc:
        turn["stream_error"] = clean(exc)
        turn["stream_status"] = getattr(exc, "status", None)
        turn["stream_code"] = clean(getattr(exc, "code", type(exc).__name__))
    finally:
        turn.update(events=dict(counts), finished=now())

def submission(box, filename):
    check = f"""cd /home/agent || exit 2
test -s {filename} && test -f {filename} && ! test -L {filename} || exit 4
head -c 4097 {filename}"""
    result = box.exec(check, ExecOptions(timeout_ms=6000))
    if result.exit_code == 0:
        return result.stdout or None
    if result.exit_code != 4:
        raise RuntimeError(f"read exited {result.exit_code}")
    return None


def wait_for_file(box, filename, watch, run, turn, clean):
    deadline = time.monotonic() + 95
    fallback = time.monotonic() + (30 if watch else 10)
    while not run.done() and time.monotonic() < deadline:
        changed = False
        if watch:
            try:
                changed = any(e.name.split("/")[-1] == filename and e.type != "remove"
                              for e in watch.get_new_events())
            except Exception as exc:
                turn["watch_error"] = clean(exc)
                watch = None
        if changed or time.monotonic() >= fallback:
            fallback = time.monotonic() + (30 if watch else 10)
            try:
                data = submission(box, filename)
                if data is not None:
                    return data
            except Exception as exc:
                turn.setdefault("read_retries", []).append(clean(exc))
                fallback = time.monotonic() + 1
        time.sleep(0.15)
    for attempt in range(3):
        try:
            return submission(box, filename)
        except Exception as exc:
            turn.setdefault("read_retries", []).append(clean(exc))
            time.sleep(attempt + 0.5)
    turn["read_error"] = "Output unavailable after three final reads"
    return None


def measure(box, task, n, last, clean, watch=None, routing=None):
    message = prompt(task, n, last)
    filename = f"r{n}.json"
    session = f"dispatch-{n}"
    turn = dict(round=n, prompt=message, session=session, score=None, cost_usd=None)
    turn["started"] = now()
    with ThreadPoolExecutor(1) as pool:
        run = pool.submit(observe, box, message, session, turn, clean, routing)
        raw = wait_for_file(box, filename, watch, run, turn, clean)
        if raw is not None:
            turn["submitted"] = now()
            if "execution" in turn and not run.done() and "done" not in turn:
                try:
                    response = box.fetch("POST", f"/v1/sandboxes/{box.id}/runtime/agents/run/cancel",
                                         json={"executionId": turn["execution"], "sessionId": session},
                                         timeout=8)
                    turn["interrupt_http"] = response.status_code
                except Exception as exc:
                    turn["interrupt_error"] = clean(exc)
        run.result()
    turn["seconds"] = round((datetime.fromisoformat(turn["finished"]) -
                             datetime.fromisoformat(turn["started"])).total_seconds(), 3)
    turn["score"], turn["reason"] = grade(task, raw)
    if turn.get("read_error"):
        turn["reason"] = turn["read_error"]
    if raw is not None:
        turn["sha256"] = hashlib.sha256(raw.encode()).hexdigest()
        if re.fullmatch(r"[\[\]0-9, \n\t\r-]+", raw):
            turn["output"] = raw
        else:
            turn["withheld"] = "non-numeric content"
    return turn
