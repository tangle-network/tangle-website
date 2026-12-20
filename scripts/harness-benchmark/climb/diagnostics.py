"""Account for missing scores and time spent in both campaigns."""
from collections import Counter

from experiment import TASKS
from results import NAMES, elapsed, reasons
from tool_check import PLAN


def instrument(rows):
    turns = [t for r in rows for t in r["turns"]]
    valid = [t for t in turns if t["score"] is not None]
    missed = [t for t in turns if t["score"] is None]
    captured = [elapsed(t["admitted"], t["submitted"]) for t in valid if "submitted" in t]
    failures = Counter()
    for t in missed:
        if t.get("end_reason") == "repeated_tool_failure":
            error = (t.get("terminal_error") or "").splitlines()
            detail = next((s.strip() for s in error if s.startswith(("SyntaxError:", "ReferenceError:"))), None)
            failures[detail or "other"] += 1
    return dict(slots=len(turns), numeric=len(valid),
                retained_files=sum(t.get("output") is not None for t in turns),
                missing=len(missed), timeouts_without_score=sum(t.get("end_reason") == "timeout" for t in missed),
                numeric_with_interrupt=sum(t.get("end_reason") == "abort" for t in valid),
                numeric_with_timeout=sum(t.get("end_reason") == "timeout" for t in valid),
                timed_submissions=len(captured),
                numeric_observed_after_90s=sum(sec > 90 for sec in captured),
                numeric_observed_after_150s=sum(sec > 150 for sec in captured),
                repeated_tool_failures=dict(sorted(failures.items())))


def diagnostics(old_records, records):
    old = [r for r in old_records if r["phase"] == "benchmark" and r.get("turns")]
    measured = [r for r in records if r["phase"] in ("measurement", "slice") and r["turns"]]
    rows = {h: [r for r in measured if r["harness"] == h] for h in NAMES}
    prior = {h: [r for r in old if r["harness"] == h] for h in NAMES}
    pilot = {}
    for w in ["tune01", "tune02", "tune03"]:
        group = [r for r in records if r["wave"] == w]
        pilot[w] = dict(all=instrument(group), by_harness={
            h: instrument([r for r in group if r["harness"] == h]) for h in sorted({r["harness"] for r in group})})
    syntax = {}
    for h in PLAN["rows"]:
        syntax[h] = {}
        for arm in PLAN["formats"]:
            sample = [r for r in records if r["phase"] == "diagnostic"
                      and r["harness"] == h and r["format"] == arm]
            syntax[h][arm] = dict(**instrument(sample), unscored=reasons(sample),
                                  valid_per_worker=[sum(t["score"] is not None for t in r["turns"])
                                                    for r in sample],
                                  by_task={task: instrument([r for r in sample if r["task"] == task])
                                           for task in TASKS})
    return dict(previous=instrument(old), measured=instrument(measured), pilots=pilot, tool_check=syntax,
                by_harness={h: dict(previous=instrument(prior[h]) if prior[h] else None,
                                    measured=instrument(group), unscored=reasons(group))
                            for h, group in rows.items()})
