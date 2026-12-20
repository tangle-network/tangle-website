"""Check archived runs with Python 3.11+ and no credentials or third-party packages."""
import json
import re
from collections import Counter
from decimal import Decimal

from calibrate import decision, fixtures
from experiment import DATA, DESIGN, ROOT, ROUNDS, SECONDS, TASKS, digest, prompt
from objectives import grade
from replay import blind, inputs, submissions
from report import build, load, read_lines, render
from results import NAMES, elapsed, total_cost
from tool_check import PLAN as TOOL_PLAN, native_prompt, panel

PLAN, FREE = "gpt-6.2-astra", "scaledown/toolcall:free"
CAP = 0.08
REPO = "5d862346205489d5e56367b75b5b15086a561da3"
OVERRIDE = {"factory-droids", "grok", "exo", "acp", "kimi-code", "claude-code"}
ROWS = (set(NAMES) - {"codex"}) | {"codex-a", "codex-b"}
PILOTS = {"tune01", "tune02", "tune03"}
# The two measured drivers predate the optional post-study submission check.
# Commits f9646cf096bf and 756332931586 retain those exact source files.
ORIGINAL = "7bcd62db5bf1daf987472a9137b7ac58f2ca22650443b3035ba15f7abe3f2fda"
PACED = "80b982f1765d072c27189ab5be5b3301a6e9a1a9d2281d4922c4d46d8d385ea9"


def expected_prompt(row, history):
    task, harness = row["task"], row["harness"]
    # JSON.stringify writes integral scores as 42, while the prompt displays 42.0.
    graded = [{**t, "score": grade(task, t["output"])[0]} for t in history]
    if row.get("format") == "native":
        assert row["phase"] == "diagnostic"
        return native_prompt(task, graded, harness)
    text = prompt(task, graded, harness)
    if row.get("wave") not in {"tune01", "tune02"}:
        return text
    # The first two pilot variants gave concrete command templates.
    n = len(history) + 1
    kind, line = "shell command", f"echo A B C D E F > /home/agent/r{n}.txt"
    if row["wave"] == "tune02":
        if harness == "nanocode":
            kind = "JavaScript exec call"
            line = 'text((await tools.exec_command({cmd: "' + line + '"})).output)'
        if harness == "prime":
            kind = "Python cell"
            line = f'open("/home/agent/r{n}.txt", "w").write("A B C D E F")'
    return (text.rsplit("\n", 1)[0] + "\nChoose six integers 0 to 100. Run one " +
            f"{kind}, replacing A B C D E F with your numbers:\n{line}\n"
            f"First write counts. Local files only. {SECONDS}s.")


def check_receipt(r, ids):
    sid, cleanup = r["sandbox"], r["cleanup"]
    assert sid and sid not in ids and r["max_spend_usd"] == CAP, sid
    assert cleanup.get("id", sid) == sid and cleanup["state"] == "deleted", sid
    assert cleanup["checked"] <= (r.get("end") or r["ended"]), sid
    ids.add(sid)


def billing_checks(b, ids):
    assert {e["id"] for e in b["registry"]["entries"]} == set(NAMES) | set(b["unavailable"])
    assert b["unavailable"]["nanoclaw"]["code"] == "HARNESS_UNAVAILABLE"
    assert {p["row"] for p in b["probes"].values()} == ROWS
    # Keep unsuccessful requests in the key ledger, including Grok's unrelated image tool.
    failures = Counter()
    for e in b["image_attempts"]["rows"]:
        assert e["source"] == "images" and e["status"] == "error" and e["upstreamStatus"] == 503
        assert e["cost"] == e["upstreamCost"] == e["inputTokens"] == e["outputTokens"] == 0
        failures[e["model"]] += 1
    for grant, receipt in (("free_allowlist", "router_spend"),
                           ("unused_free_route_allowlist", "unused_free_route_spend")):
        allowed = set(b[grant])
        bill = b[receipt]
        assert allowed and all(m.endswith(":free") for m in allowed)
        assert bill["totals"]["chargedUsd"] == 0
        assert sum(m["requests"] for m in bill["models"]) == bill["totals"]["requests"]
        for m in bill["models"]:
            assert m["chargedUsd"] == 0
            if m["model"] not in allowed:
                assert receipt == "router_spend" and m["inputTokens"] == m["outputTokens"] == 0
                assert failures.pop(m["model"]) == m["requests"] == m["errors"]
    assert not failures
    assert FREE in b["free_allowlist"]
    assert any(c["id"] == FREE and c["routeable"] and
               all(Decimal(x) == 0 for x in c["pricing"].values()) for c in b["cards"])
    assert any(c.get("pass") and c["model"] == FREE and c["usage"]["cost"] == 0
               for c in b["router_checks"])
    for p in b["probes"].values():
        check_receipt(p, ids)
        assert p["receipt"] == "created" and p["granted_only_requested"] and p["file_verified"]
        assert p["turn_override"] == (p["row"] in OVERRIDE)
        if p["row"] in ("codex-a", "codex-b"):
            assert p["auth_format"] == "cliAuth.bundle" and p["route"] == "chatgpt-plan"
            assert p["requested_model"] == PLAN
        else:
            assert p["requested_model"] == FREE and p["route"] == "router-free"
        assert any(e.get("executionId") and e.get("effective", {}).get("model") == p["requested_model"]
                   for e in p["events"])


def check_turns(row, execution_ids):
    prev = row.get("released", row["ready"])
    assert row["grant"] and row["repository"] == REPO and row["row"] in ROWS
    plan = row["row"] in {"codex-a", "codex-b"}
    assert row["harness"] == ("codex" if plan else row["row"])
    assert row["model"] == (PLAN if plan else FREE)
    assert [t["round"] for t in row["turns"]] == list(range(1, ROUNDS + 1))
    for i, t in enumerate(row["turns"]):
        ref = f"{row['id']}/{i+1}"
        assert t["prompt"] == expected_prompt(row, row["turns"][:i]), ref
        assert t["session"] == f"dispatch-{i+1}"
        assert prev <= t["started"] <= t["finished"] <= row["end"], ref
        assert elapsed(t["started"], t["finished"]) == t["seconds"]
        prev = max(t["finished"], t.get("submitted", ""))
        if "events" in t:
            assert bool(t["events"].get("compute.cost")) == (t["cost_usd"] is not None), ref
            assert t["events"].get("execution.started", 0) == int("execution" in t), ref
        if "execution" in t:
            assert t["execution"] and t["execution"] not in execution_ids, ref
            execution_ids.add(t["execution"])
            assert t["started"] <= t["admitted"] <= t["finished"], ref
            assert t["backend"] == row["harness"] and t["effective"]["model"] == row["model"], ref
        else:
            assert t["stream_code"] == "RATE_LIMIT_EXCEEDED" and t["stream_status"] == 429, ref
            assert not t["events"] and t["output"] is None and t["score"] is None, ref
        for refusal in t.get("refusals", []):
            assert refusal["status"] == 429 and refusal["end"] <= t["started"]
        if t["output"] is not None:
            assert t["started"] <= t["submitted"] <= row["end"], ref
            assert t["sha256"] == digest(t["output"].encode()), ref
        score, info = grade(row["task"], t["output"])
        assert score == t["score"] and t["feedback"] == (t.get("read_error") or info), ref


def check_assignments(records, manifests, billing, usage, ids, execution_ids):
    index = {r["id"]: r for r in records}
    assert [job["id"] for w in manifests for job in w["manifest"]] == list(index)
    assert len(index) == len(records)
    started, refused = set(), set()
    for wave in manifests:
        label = wave["label"]
        assert wave["workers"] == len(wave["manifest"]) and wave["rounds"] == ROUNDS
        assert wave["max_spend_usd"] == CAP
        assert wave["paced"] == (label.removeprefix("fill-") in {"audio", "bakery", "paced-traffic", "format"})
        assert wave["follow_up_spacing_seconds"] == (0.5 if wave["paced"] else 0)
        expected = {"objectives.py", "design.json", "calibrate.py"}
        if label not in {"tune01", "tune02"}:
            expected.add("experiment.py")
        if wave["phase"] == "diagnostic":
            expected.add("live.py")
        elif label != "tune01":
            assert wave["sources"]["live.py"] == (PACED if wave["paced"] else ORIGINAL)
        for name in expected:
            assert digest((ROOT / name).read_bytes()) == wave["sources"][name], name
        for job in wave["manifest"]:
            r = index[job["id"]]
            assert all(r[k] == v for k, v in job.items())
            assert r["phase"] == wave["phase"] and r["wave"] == label and r["start"] >= wave["start"]
            assert r["max_spend_usd"] == CAP and r["max_lifetime_seconds"] == wave["max_lifetime_seconds"]
            assert r["probe"] == wave["probes"][r["row"]]
            p = billing["probes"][r["probe"]]
            assert p["row"] == r["row"] and p["requested_model"] == r["model"] and p["ended"] <= r["start"]
            if "sandbox" not in r:
                assert r["error_code"] == "CAPACITY_EXHAUSTED" and not r["turns"]
                refused.add(r["id"])
                continue
            check_receipt(r, ids)
            assert r["issued"] == "created" and r["grant"]
            started.add(r["sandbox"])
            if not r["turns"]:
                assert r["error_status"] == 502 and "initialized" not in r and "released" not in r
                refused.add(r["id"])
                continue
            assert r["start"] <= r["requested"] <= r["ready"] <= r["initialized"] <= r["released"]
            assert r["turn_override"] == (r["harness"] in OVERRIDE)
            assert not r.get("error") and not r.get("additional_cleanup")
            check_turns(r, execution_ids)
    # Every fill must replace an empty reservation for exactly the same route and task.
    assert {"fill-" + k for k in refused} == {k for k in index if k.startswith("fill-")}
    for key in refused:
        attempt, fill = index[key], index["fill-" + key]
        assert fill["start"] >= attempt["end"] and "sandbox" in fill
        assert all(fill[a] == attempt[a] for a in ("row", "task", "harness", "model"))
    assert not usage["unavailable"] and usage["group_by"] == "sandbox"
    assert set(usage["sandbox_rows"]) == started
    assert all(0 < total_cost(usage, sid) <= Decimal(str(CAP)) for sid in started)
    return index


def check_calibration(records, calibration, protocol, manifests):
    reference = fixtures()
    assert reference == load(DATA / "fixtures.json")
    assert calibration["wave"] == "tune03" and {j["wave"] for j in calibration["pilots"]} == PILOTS
    for pilot in [*calibration["pilots"], calibration]:
        jobs = [r for r in records if r["wave"] == pilot["wave"]]
        assert {(r["row"], r["task"]) for r in jobs} == {
            (a, t) for a in DESIGN["pilot_rows"] for t in TASKS}
        assert len(jobs) == 15 and all(r["phase"] == "calibration" for r in jobs)
        assert pilot["results"] == decision(jobs, reference)
    jobs = [r for r in records if r["wave"] == calibration["wave"]]
    assert calibration["round_one"] == {r["id"]: r["turns"][0]["score"] for r in jobs}
    assert all(v["passed"] for v in calibration["results"].values())
    assert max(r["turns"][0]["finished"] for r in jobs) <= calibration["when"]
    assert protocol["initial"]["recorded"] <= calibration["when"]
    assert calibration["when"] <= min(m["start"] for m in manifests if m["phase"] != "calibration")
    assert calibration["sources"] == next(w["sources"] for w in manifests if w["label"] == "tune03")
    assert protocol["amendment"]["when"] <= min(r["released"] for r in records if r["wave"] == "audio")


def check_examples(examples, ids, execution_ids):
    checks = {}
    for e in examples:
        r = e["record"]
        check_receipt(r, ids)
        assert r["grant"] and r["repository"] == REPO and not r.get("failed")
        if e["kind"] == "probe":
            t, = r["turns"]
            assert t["execution"] and (t["output"] or "").strip() == "7429"
            assert t["backend"] == r["harness"] and t["effective"]["model"] == r["model"]
            checks[e["language"], r["row"]] = r
        else:
            assert e["kind"] == "example"
            check_turns(r, execution_ids)
    for e in examples:
        if e["kind"] == "example":
            r = e["record"]
            p = checks[e["language"], r["row"]]
            assert p["model"] == r["model"] and p["end"] <= r["start"]


def check_replay(index, ids):
    for late in read_lines(DATA / "late.jsonl"):
        r = index[late["id"]]
        original = r["turns"][late["round"] - 1]
        assert original["execution"] == late["execution"] and original.get("read_error")
        assert original["score"] is None and original["output"] is None
        assert r["sandbox"] == late["sandbox"] and r["task"] == late["task"]
        assert late["sha256"] == digest(late["output"].encode())
        assert grade(r["task"], late["output"]) == (late["score"], late["feedback"])
    replay = load(DATA / "replay.json")
    check_receipt(replay, ids)
    assert replay["isolated"] == "isolated" and replay["mismatches"] == []
    for f in ("independent.mjs", "replay.mjs"):
        assert replay["sources"][f] == digest((ROOT / f).read_bytes())
    all_rows = submissions(DATA)
    assert replay["input_sha256"] == digest(blind(all_rows).encode())
    expected = {ref: list(grade(task, raw)) for ref, task, raw in inputs(all_rows)}
    assert len(expected) == replay["rows"] == sum(len(r["turns"]) for r in all_rows)
    assert replay["grades"] == expected
    assert replay["scored"] == sum(pair[0] is not None for pair in expected.values())
    return replay


def check_overlap(rows, concurrency, workers=None):
    # Recount the fixed group directly from the original turn receipts.
    period = concurrency["common_interval_all_harnesses"]
    assert period["seconds"] == elapsed(period["start"], period["end"]) > 0
    group, members = {}, {}
    for row in rows:
        for turn in row["turns"]:
            admitted = turn.get("admitted")
            end = min(turn[k] for k in ("submitted", "done", "finished") if k in turn)
            if admitted and admitted <= period["start"] and end >= period["end"]:
                assert row["sandbox"] not in group
                group[row["sandbox"]] = row["harness"]
                members[row["id"]] = turn["round"]
    if workers is not None:
        assert members == workers
    assert len(group) == period["agents"] >= 100
    assert Counter(group.values()) == period["by_harness"]
    assert set(group.values()) == set(NAMES)


def audit():
    ids, executions = set(), set()
    records = read_lines(DATA / "records.jsonl")
    manifests, billing, usage, gate, protocol = (load(DATA / (s + ".json")) for s in
        ("manifests", "billing", "usage", "calibration", "protocol"))
    billing_checks(billing, ids)
    for r in read_lines(DATA / "setup.jsonl"):
        check_receipt(r, ids)
    index = check_assignments(records, manifests, billing, usage, ids, executions)
    check_calibration(records, gate, protocol, manifests)
    guard = protocol["text_guard"]
    scope = billing["probes"][guard["probe"]]["request_scope"]
    assert scope == guard["scope"] and scope["hosts"] == ["router.tangle.tools"]
    assert set(scope["paths"]) == {"/v1/models", "/v1/models/*", "/v1/chat/*", "/v1/responses",
                                   "/v1/responses/*", "/v1/api-key", "/v1/key"}
    for w in manifests:
        if w["label"].endswith("paced-traffic") and "grok" in w["probes"]:
            assert guard["when"] <= w["start"] and w["probes"]["grok"] == guard["probe"]
    check_examples(read_lines(DATA / "examples.jsonl"), ids, executions)
    replay = check_replay(index, ids)
    snapshot = DATA.parent.parent / "harness-benchmark.json"
    stored = load(snapshot)["climb"]
    assert re.fullmatch(r"https://raw\.githubusercontent\.com/tangle-network/tangle-website/"
                        r"[0-9a-f]{40}/src/data/harness-benchmark/climb/records\.jsonl", stored["source"])
    study, summary = build(DATA, stored["source"])
    assert study == stored and load(DATA / "summary.json") == summary
    assert render(snapshot.read_text(), study) == snapshot.read_text()
    measured = [r for r in records if r["turns"] and r["phase"] in ("slice", "measurement")]
    assert len(measured) == study["fleet"]["agents"] and len(study["runs"]) == ROUNDS * len(measured)
    assert billing["router_spend"]["observed"] >= max(r["end"] for r in records)
    control = protocol["tool_check"]
    assert control["plan"] == TOOL_PLAN and control["source"] == digest((ROOT / "tool_check.py").read_bytes())
    assert max(r["end"] for r in measured) <= control["when"]
    diagnostic, = [m for m in manifests if m["phase"] == "diagnostic"]
    def assigned(label, row, task):
        return dict(id=f"{label}-{row}-{task}", row=row, harness=row, model=FREE, task=task)
    assert diagnostic["start"] >= control["when"]
    assert panel(assigned) == diagnostic["manifest"] == control["assignments"]
    paced = [r for r in measured if r["wave"].removeprefix("fill-") in {"audio", "bakery", "paced-traffic"}]
    assert len(paced) == summary["cohorts"]["paced"]["six_executions"]
    check_overlap(measured, summary["concurrency"])
    check_overlap(paced, summary["cohorts"]["paced"]["concurrency"])
    for task in TASKS:
        counts = Counter(r["row"] for r in paced if r["task"] == task)
        assert counts == {a: (30 if a.startswith("codex-") else 6) for a in ROWS}
        stats = summary["cohorts"]["paced"]["by_task"][task]
        assert stats["concurrency"]["peak"] >= 100
        workers = [r for r in paced if r["task"] == task]
        check_overlap(workers, stats["concurrency"])
        first = [dict(r, turns=[r["turns"][0]]) for r in workers]
        check_overlap(first, summary["first_round_concurrency"][task], summary["concurrent_workers"][task])
        maximum = gate["results"][task]["maximum"]
        for r in measured:
            if r["task"] == task:
                assert all(t["score"] is None or t["score"] <= maximum for t in r["turns"])
    print(json.dumps(dict(**study["fleet"], rounds=summary["rounds"], executions=summary["executions"],
                          scored=summary["overall"]["scored"], rechecked=replay["scored"],
                          raw_sha256=digest((DATA / "records.jsonl").read_bytes()))))


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Run without -O to evaluate assertions")
    audit()
