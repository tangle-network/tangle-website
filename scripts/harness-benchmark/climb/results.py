"""Compute outcomes without copying a best value over any missed or worse attempt."""
from collections import Counter, defaultdict
from datetime import datetime
from decimal import Decimal
from math import comb
from statistics import median

from experiment import ROUNDS, TASKS, prompt

NAMES = {"codex": "Codex", "opencode": "OpenCode", "pi": "Pi", "prime": "Prime Agent",
         "hermes": "Hermes", "nanocode": "NanoCode", "openclaw": "OpenClaw",
         "factory-droids": "Factory Droid", "grok": "Grok", "exo": "Exo",
         "acp": "ACP (Hermes)", "kimi-code": "Kimi Code", "claude-code": "Claude Code"}


def elapsed(start, end):
    return round((datetime.fromisoformat(end) - datetime.fromisoformat(start)).total_seconds(), 3)


def intervals(rows):
    for row in rows:
        for t in row["turns"]:
            if "admitted" in t:
                stop = min(t[k] for k in ("submitted", "done", "finished") if k in t)
                if t["admitted"] < stop:
                    yield t["admitted"], stop, row["sandbox"], t["round"]


def concurrency(rows):
    events = defaultdict(list)
    harness = {r["sandbox"]: r["harness"] for r in rows}
    for start, stop, sid, _ in intervals(rows):
        events[start].append((1, sid, stop))
        events[stop].append((-1, sid, stop))
    times = sorted(events)
    active, first_peak, witness = {}, {}, None
    peak, at, until, ms = 0, None, None, 0
    for i, when in enumerate(times):
        for action, sid, stop in sorted(events[when]):
            if action < 0:
                del active[sid]
            else:
                if sid in active:
                    raise ValueError("Overlapping turns in one sandbox")
                active[sid] = stop
        if len(active) > peak:
            peak, at, until = len(active), when, times[i + 1]
            first_peak = dict(sorted(Counter(harness[s] for s in active).items()))
        if len(active) >= 100:
            ms += round(1000 * elapsed(when, times[i + 1]))
            # A single group of 100 spanning every harness must stay active for the whole interval.
            # Its latest end is bounded by the 100th latest stop and each harness's last exit.
            latest = {}
            for sid, stop in active.items():
                h = harness[sid]
                latest[h] = max(latest.get(h, ""), stop)
            if latest.keys() == NAMES.keys():
                end = min(sorted(active.values())[-100], min(latest.values()))
                seconds = elapsed(when, end)
                if witness is None or seconds > witness["seconds"]:
                    counts = Counter(harness[s] for s in active if active[s] >= end)
                    witness = dict(start=when, end=end, seconds=seconds,
                                   agents=sum(counts.values()), by_harness=dict(sorted(counts.items())))
    return dict(peak=peak, first_peak_start=at, first_peak_end=until, first_peak_by_harness=first_peak,
                seconds_at_least_100=ms / 1000, common_interval_all_harnesses=witness)


def vector(row):
    by_round = {t["round"]: t["score"] for t in row["turns"]}
    return [by_round.get(i) for i in range(1, ROUNDS + 1)]


def new_bests(scores):
    """Strict new highs after a scored round one. A missing start has no baseline."""
    if scores[0] is None:
        return None
    best = scores[0]
    rounds = []
    for k, value in enumerate(scores[1:], start=2):
        if value is not None and value > best:
            best = value
            rounds.append(k)
    return rounds


def trajectory(row, usd):
    scores = vector(row)
    first, last = scores[0], scores[-1]
    best = max((v for v in scores if v is not None), default=None)
    observed = first is not None and any(v is not None for v in scores[1:])
    return dict(id=row["id"], wave=row["wave"], agent=row["harness"], task=row["task"],
                sandbox=row["sandbox"], scores=scores,
                region=row["region"], first=first, best=best,
                rounds_to_best=scores.index(best) + 1 if best is not None else None,
                improved=(best > first) if observed else None, last=last,
                new_best_rounds=new_bests(scores) if observed else None,
                seconds=elapsed(row["start"], row["end"]), compute_usd=float(usd))


def ratio(a, b):
    return round(a / b, 6) if b else None


def middle(values):
    return round(median(values), 6) if values else None


def first_only(xs):
    """Exact best-of-six expectation over distinct valid first submissions from this cell."""
    pool = sorted(v[0] for v in xs if v[0] is not None)
    n = len(pool)
    if n < ROUNDS:
        return dict(firsts=n, expected_improved_share=None, expected_best=None)
    # With this first value fixed, a tie or loss draws all five from values <= it.
    ways = comb(n - 1, ROUNDS - 1)
    failures = sum(comb(sum(other <= x for other in pool) - 1, ROUNDS - 1) for x in pool)
    # In sorted order, i can be the last of a sample in C(i,5) different ways.
    num = sum(v * comb(i, ROUNDS - 1) for i, v in enumerate(pool))
    return dict(firsts=n, expected_improved_share=ratio(n * ways - failures, n * ways),
                expected_best=round(num / comb(n, ROUNDS), 6))


def outcomes(rows, same_task=False, same_harness=False):
    xs = [vector(r) for r in rows]
    present = [[s for s in v if s is not None] for v in xs]
    eligible = [v for v in xs if v[0] is not None and any(s is not None for s in v[1:])]
    paired = [v for v in xs if v[0] is not None and v[-1] is not None]
    complete = [v for v in xs if None not in v]
    gains_per_complete_run = Counter(len(new_bests(v)) for v in complete)
    first_and_best = [(v[0], max(s for s in v if s is not None)) for v in eligible]
    improved = sum(a < b for a, b in first_and_best)
    kept = sum(v[-1] > v[0] for v in paired)
    worse = sum(v[-1] < v[0] for v in paired)
    transitions = [(a, b) for v in xs for a, b in zip(v, v[1:]) if a is not None and b is not None]
    rounds = [v.index(max(seen)) + 1 for v, seen in zip(xs, present) if seen]
    result = dict(
        assigned=len(xs), scored=sum(map(len, present)), all_six=len(complete),
        scored_by_round=[sum(v[k] is not None for v in xs) for k in range(ROUNDS)],
        comparable=len(eligible), improved=improved,
        improved_by_round=[sum(v[0] is not None and any(s is not None and s > v[0] for s in v[1:k+1])
                               for v in xs) for k in range(ROUNDS)],
        improved_share_all=ratio(improved, len(xs)), improved_share_comparable=ratio(improved, len(eligible)),
        complete_improved=sum(max(v) > v[0] for v in complete),
        complete_new_best_counts=[gains_per_complete_run[k] for k in range(ROUNDS)],
        complete_improved_after_second=sum(max(v[2:]) > max(v[:2]) for v in complete),
        complete_ended_at_best=sum(v[-1] == max(v) for v in complete),
        paired=len(paired), final_improved=kept, final_tied=len(paired) - kept - worse,
        final_regressed=worse, missing_endpoint=len(xs) - len(paired),
        adjacent_pairs=len(transitions), adjacent_regressions=sum(a > b for a, b in transitions),
        best_round_counts=[rounds.count(n) for n in range(1, ROUNDS + 1)],
        median_rounds_to_best=middle(rounds), no_score=len(xs) - len(rounds))
    if same_task:
        gains = sorted(b - a for a, b in first_and_best)
        result.update(
            first_observed=sum(v[0] is not None for v in xs),
            gain_range=[round(gains[0], 6), round(gains[-1], 6)] if gains else None,
            median_final_paired=middle([v[-1] for v in paired]),
            median_first_paired=middle([v[0] for v in paired]),
            median_first=middle([a for a, _ in first_and_best]),
            median_best=middle([b for _, b in first_and_best]),
            median_gain=middle([b - a for a, b in first_and_best]),
            median_by_round_complete=[middle([v[k] for v in complete]) for k in range(ROUNDS)],
            complete_mean_best=round(sum(max(s) for s in complete) / len(complete), 6) if complete else None,
            best=max((x for v in present for x in v), default=None))
        if same_harness:
            result["six_fresh_starts"] = first_only(xs)
    return result


def reasons(rows):
    counts = Counter()
    for row in rows:
        for t in row["turns"]:
            if t["score"] is not None:
                continue
            if t["output"] is not None:
                why = "invalid decision"
            elif not t.get("execution"):
                why = "HTTP 429 before execution" if t.get("stream_status") == 429 else "no execution receipt"
            elif t.get("read_error"):
                why = "read failed"
            else:
                why = t.get("end_reason") or "stream ended without terminal event"
            counts[why] += 1
    return dict(sorted(counts.items()))


def total_cost(usage, sid):
    return sum(Decimal(str(x["cost_usd"])) for x in usage["sandbox_rows"][sid])


def multi_start(rows):
    cells = defaultdict(list)
    for row in rows:
        cells[row["harness"], row["task"]].append(vector(row))
    count = wins = 0
    expected = 0.0
    for vectors in cells.values():
        chance = first_only(vectors)["expected_improved_share"]
        if chance is None:
            continue
        valid = [v for v in vectors if None not in v]
        count += len(valid)
        wins += sum(max(v) > v[0] for v in valid)
        expected += chance * len(valid)
    return dict(complete_with_control=count, improved=wins,
                observed_share=ratio(wins, count), expected_fresh_share=ratio(expected, count))


def by_task(rows):
    groups = {k: [r for r in rows if r["task"] == k] for k in TASKS}
    return {k: dict(**outcomes(group, same_task=True), concurrency=concurrency(group))
            for k, group in groups.items() if group}


def tasks_by_route(rows):
    return {route: {k: outcomes([r for r in rows if r["task"] == k and
                                  (r["harness"] == "codex") == is_plan], same_task=True)
                    for k in TASKS}
            for route, is_plan in (("plan", True), ("free", False))}


def cohort(rows, usage):
    start, end = min(r["start"] for r in rows), max(r["end"] for r in rows)
    totals = sum(total_cost(usage, r["sandbox"]) for r in rows)
    attempts = sum(len(r["turns"]) for r in rows)
    ran = sum("execution" in t for r in rows for t in r["turns"])
    return dict(start=start, end=end, agents=len(rows), rounds=attempts, executions=ran,
                six_fresh_by_route={label: multi_start([
                    r for r in rows if (r["harness"] == "codex") == plan])
                    for label, plan in (("plan", True), ("free", False))},
                six_executions=sum(sum("execution" in t for t in r["turns"]) == ROUNDS for r in rows),
                wall_seconds=elapsed(start, end), compute_usd=float(totals),
                concurrency=concurrency(rows), unscored=reasons(rows), overall=outcomes(rows),
                by_task=by_task(rows),
                six_fresh_starts=multi_start(rows),
                by_route={label: outcomes([r for r in rows if (r["harness"] == "codex") == plan])
                          for label, plan in (("plan", True), ("free", False))})


def paced_wave(wave):
    return wave.removeprefix("fill-") in {"audio", "bakery", "paced-traffic"}


def first_round_groups(rows):
    """Use only the initial execution, even when a follow-up overlaps a slower first response."""
    counts, selected = {}, {}
    for task in TASKS:
        subset = [dict(r, turns=r["turns"][:1]) for r in rows if r["task"] == task]
        counts[task] = concurrency(subset)
        period = counts[task]["common_interval_all_harnesses"]
        ids = {r["sandbox"]: r["id"] for r in subset}
        selected[task] = {} if not period else dict(sorted(
            (ids[sid], n) for start, stop, sid, n in intervals(subset)
            if start <= period["start"] and stop >= period["end"]))
    return counts, selected


def project(records, usage, calibration, source):
    attempts = [r for r in records if r["phase"] in ("slice", "measurement")]
    rows = [r for r in attempts if any(t.get("execution") for t in r["turns"])]
    if len(rows) != len({r["sandbox"] for r in rows}):
        raise ValueError("Repeated sandbox")
    turns = [t for r in rows for t in r["turns"]]
    start, end = min(r["start"] for r in attempts), max(r["end"] for r in attempts)
    billed = {r["sandbox"]: total_cost(usage, r["sandbox"]) for r in rows}
    peak = concurrency(rows)
    fleet = dict(agents=len(rows), concurrent_peak=peak["peak"], wall_seconds=elapsed(start, end),
                 compute_usd=float(sum(billed.values())))
    tasks, agents, cells = [], [], []
    for k, spec in TASKS.items():
        g = [r for r in rows if r["task"] == k]
        cal = calibration["results"][k]
        tasks.append(dict(id=k, title=spec["title"], unit=spec["unit"], direction="maximize",
                          prompt=prompt(k, []), scorer="scripts/harness-benchmark/climb/objectives.py#" + k,
                          calibration=cal, outcomes=outcomes(g, same_task=True),
                          concurrency=concurrency(g),
                          optimal_first=sum(vector(r)[0] == cal["maximum"] for r in g),
                          ever_optimal=sum(cal["maximum"] in vector(r) for r in g),
                          distinct_scores=len({x for r in g for x in vector(r) if x is not None})))
    for h, name in NAMES.items():
        g = [r for r in rows if r["harness"] == h]
        if not g:
            continue
        models = {r["model"] for r in g}
        if len(models) != 1:
            raise ValueError("Mixed route")
        agents.append(dict(id=h, name=name, harness=h, model=models.pop(),
                           billing="ChatGPT plan" if h == "codex" else "Tangle Router :free"))
        for k in TASKS:
            cells.append(dict(agent=h, task=k, **outcomes(
                [r for r in g if r["task"] == k], same_task=True, same_harness=True)))
    runs = [dict(task=r["task"], agent=r["harness"], round=t["round"], score=t["score"],
                 sandbox=r["sandbox"], region=r["region"], seconds=t["seconds"], cost_usd=t["cost_usd"])
            for r in rows for t in r["turns"]]
    groups = dict(original_schedule=[r for r in rows if not r["wave"].endswith("paced-traffic")],
                  paced=[r for r in rows if paced_wave(r["wave"])])
    cohorts = {name: cohort(g, usage) for name, g in groups.items() if g}
    if "paced" in cohorts:
        cohorts["paced"]["tasks_by_route"] = tasks_by_route(groups["paced"])
    refused = [r["id"] for r in attempts if "sandbox" not in r]
    setup = {r["id"]: float(total_cost(usage, r["sandbox"])) for r in attempts
             if r.get("sandbox") and not r["turns"]}
    result = dict(id="six-round-climb", tasks=tasks, agents=agents, runs=runs, cohorts=cohorts,
                  concurrency=peak, unscored=reasons(rows), executions=sum("execution" in t for t in turns),
                  refused_placements=refused, failed_setup_usd=setup,
                  trajectories=[trajectory(r, billed[r["sandbox"]]) for r in rows],
                  by_agent_task=cells, overall=outcomes(rows), fleet=fleet, measured=end, source=source)
    summary = dict(start=start, end=end, fleet=fleet, overall=result["overall"], concurrency=peak,
                   cohorts=cohorts, all_attempts=cohort(rows, usage),
                   rounds=len(turns), executions=sum("execution" in t for t in turns),
                   unscored=reasons(rows), missing_meters=sum(t["cost_usd"] is None for t in turns),
                   metered_prompt_usd=float(sum(Decimal(str(t["cost_usd"])) for t in turns
                                                if t["cost_usd"] is not None)),
                   refused_placements=refused, failed_setup_usd=setup,
                   tasks={t["id"]: dict(**t["outcomes"], concurrency=t["concurrency"],
                                        optimal_first=t["optimal_first"], ever_optimal=t["ever_optimal"],
                                        distinct_scores=t["distinct_scores"]) for t in tasks},
                   by_agent_task=cells,
                   paced_by_agent_task=[
                       dict(agent=h, task=k, **outcomes([
                           r for r in groups["paced"] if r["task"] == k and r["harness"] == h],
                           same_task=True, same_harness=True))
                       for h in NAMES for k in TASKS],
                   by_harness={h: outcomes([r for r in rows if r["harness"] == h]) for h in NAMES},
                   by_wave={w: cohort([r for r in rows if r["wave"] == w], usage)
                            for w in dict.fromkeys(r["wave"] for r in rows)})
    summary["all_attempts"]["tasks_by_route"] = tasks_by_route(rows)
    if "paced" in cohorts:
        summary["first_round_concurrency"], summary["concurrent_workers"] = first_round_groups(groups["paced"])
    return result, summary
