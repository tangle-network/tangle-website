# 280 coding agents, 117 running at once

On December 20, 2026, one Python program ran nine coding harnesses in 280 separate Tangle sandboxes. The four waves took **32 minutes 46.33 seconds** from the first create request through the last deletion check. Tangle metered **$1.063 in sandbox compute**. The Router charged $0. Two existing ChatGPT plans supplied the Codex runs. Subscription fees are outside that figure.

[Homepage data](harness-benchmark.json) · [Raw records](harness-benchmark/records.jsonl) · [Outcomes by agent and task](harness-benchmark/summary.json) · [Python](../../scripts/harness-benchmark/run.py) · [TypeScript](../../scripts/harness-benchmark/run.mts)

The [six-round follow-up](harness-benchmark/climb/README.md) measures improvement on three harder simulations. Its data is under `climb` in the same JSON file.

## What changed by round four

Of 280 runs, 130 produced scores in both the first and fourth rounds. Two improved, 126 tied and two regressed. **115 of those 130 started at a proven optimum.** Five runs beat their first score at least once. One Codex run, `scale04-codex-a-pack`, went from 52 rolls to 46 and stayed there. A run can lose a gain or miss a later submission. The comparison uses the actual fourth score, with no carry-forward.

| Objective, 56 runs each | Proven minimum | Scored all four | Improved | Tied | Regressed | Missing either endpoint |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Longest load on seven workers | 605 | 23 | 0 | 26 | 1 | 29 |
| Rolls needed for 80 cuts | 46 | 29 | 1 | 29 | 0 | 26 |
| Round trip in blocks | 8,760 | 31 | 0 | 31 | 0 | 25 |
| Weighted wire length | Unknown | 0 | 1 | 11 | 1 | 43 |
| Distance to four depots in blocks | 18,834 | 27 | 0 | 29 | 0 | 27 |

The [bounds checker](../../scripts/harness-benchmark/bounds.py) uses total load, a packing weight bound, a [tour certificate](../../scripts/harness-benchmark/tour-certificate.json) and exhaustive depot enumeration. Each bound matches a recorded valid output. The shortest observed wiring cost was 13,006. No wiring run scored in all four rounds.

## Coverage

Each cell counts rounds with a numeric objective. Codex attempted 128 rounds per task, split evenly over two seats. Each other harness attempted 12 per task. A zero here means no valid submission. Only one free-lane run produced both endpoint scores. Different models, uneven replication and missing scores prevent a harness ranking.

| Harness | Runs | Load | Rolls | Tour | Wiring | Depots | Paired runs |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Codex | 160 | 119 | 124 | 126 | 72 | 123 | 129 |
| OpenCode | 15 | 6 | 0 | 2 | 0 | 2 | 1 |
| Pi | 15 | 2 | 2 | 2 | 1 | 0 | 0 |
| Prime Agent | 15 | 1 | 0 | 0 | 0 | 0 | 0 |
| Hermes | 15 | 2 | 1 | 1 | 1 | 0 | 0 |
| NanoCode | 15 | 0 | 0 | 0 | 0 | 0 | 0 |
| OpenClaw | 15 | 3 | 1 | 2 | 0 | 0 | 0 |
| Factory Droid | 15 | 2 | 1 | 2 | 1 | 1 | 0 |
| Grok | 15 | 1 | 0 | 2 | 2 | 0 | 0 |

Each assignment in the raw records names its [billing probe](harness-benchmark/billing.json). Before starting a row, its harness wrote a known file in a separate sandbox. Both Codex seats used ChatGPT CLI login bundles with `gpt-6.2-astra`. The other eight harnesses used `scaledown/toolcall:free` through a key restricted to free Router models. The tool-only route wrote its probe files before timing out on the final reply. A separate Router tool call confirmed zero cost on that model. The Router ledger includes probes, pilots and reproduction checks. Claude, GLM and Kimi plans were exhausted. The credential resolver did not support a Grok subscription, so Grok used the free route.

## Measurement

- **Unit.** One run is one fresh worker on one task for four rounds. `fleet.agents` counts distinct worker sandboxes. The nine entries in `agents` describe harness/model combinations. Each item in `runs` is a round. Join by sandbox ID and order by round.
- **Workload.** Each worker checked out the same [inputs](../../scripts/harness-benchmark/inputs.py) at `b921b15c282e16d958b4c4d0c2120d5161420e2a`. The [prompt](../../scripts/harness-benchmark/workload.py) changes only by task, round and feedback. Each new session keeps the files. The [grader](../../scripts/harness-benchmark/grade.py) uses the original inputs outside the agent sandbox. Smaller values win. A failed round supplies a constraint violation or missing-file message.
- **Submissions.** The controller requested a 90-second limit per round and read the first nonempty regular file it observed, including a final read at stream end. It interrupted that execution after submission, so an abort can have a valid grade. Three timed-out turns also had valid files. The controller stored numeric submissions verbatim up to the 4,097-byte read limit. Non-numeric content has a digest and rejection reason only.
- **Missing data.** Of 1,120 rounds, 605 scored, 30 files were invalid and 485 had no submission. Of the latter, 339 timed out, 49 repeated a failing tool call, two failed and 95 streams ended without a terminal event. A null score stays null. There were 110 runs with all four scores.
- **Concurrency.** The [manifests](harness-benchmark/manifests.json) count 417 assignments. Capacity or spend-cap provisioning refused 137 before a sandbox was issued. Only those placements were retried. The four waves admitted 60, 43, 117 and 60 workers. We added balanced replicas within each harness across tasks to measure concurrency and get more complete four-round sequences. Peak counts overlapping client-observed execution intervals from admission until the earliest submission, completion or stream end. On wave three all 117 first rounds overlapped from 05:08:53.880 to 05:09:04.492 UTC. This measures active executions, including waits for tools and models.
- **Compute.** [Sandbox usage](harness-benchmark/usage.json) contains the hourly bill by sandbox ID. The fleet sum includes startup, staging and idle time for the 280 workers. Every sandbox had a $0.08 cap. Untagged IDs identify the EU control region, recorded as `eu1`. Round seconds measure the prompt stream. The 1,047 returned `compute.cost` amounts are part of the same bill. The other 73 streams ended together before the meter arrived. Their costs stay null. The hourly bill covers those sandboxes.
- **Independent replay.** A [second grader](../../scripts/harness-benchmark/score.mjs) in a fresh isolated sandbox rebuilt the inputs and received task IDs and outputs without prior scores. [All 605 numeric grades agreed](harness-benchmark/replay.json). It also rejected 12 malformed numeric files and returned null on 485 absent files. The 18 withheld files were excluded.

## Reproduce

From the repository root, run `python3 scripts/harness-benchmark/audit.py` with Python 3.11 or newer. It needs no network or credentials. It checks the assignments, probe ordering, inputs, feedback, output digests, scores, bounds, replay, timing, cleanup, bill and both projections. To repeat just the independent sandbox replay, run `python3 scripts/harness-benchmark/verify.py` with the Python SDK and a Sandbox API key.

For new live runs, use [tangle-sandbox 0.1.14](https://pypi.org/project/tangle-sandbox/0.1.14/) or [@tangle-network/sandbox 1.0.1137](https://www.npmjs.com/package/@tangle-network/sandbox/v/1.0.1137) with Node 22.24 or newer. Use a clean environment with `TANGLE_API_KEY` supplied by your secret manager. For Codex, supply `CODEX_LOGIN_A` and `CODEX_LOGIN_B` as JSON references of the form `{"account":"<account>","secretEnv":"<secret name>","format":"bundle"}`. Each points to a distinct ChatGPT login stored in Sandbox. For the other rows, `ROUTER_FREE_SECRET` names a bearer proxy secret scoped to `router.tangle.tools` with a free-only model allowlist. Keep credential values out of the checkout.

```sh
python3 scripts/harness-benchmark/run.py codex-a schedule
node --experimental-strip-types scripts/harness-benchmark/run.mts opencode schedule
```

Replace the two arguments with `fleet` to repeat the admitted assignments in their four waves. Choose one language. Both programs create new billable sandboxes, probe configured routes first and journal each result under a fresh `dispatch-*` directory. Capacity, output, timing and charges can vary. The manifests pin the original Python drivers, including the admission changes between waves.

Run `python3 scripts/harness-benchmark/report.py <dispatch-directory>` with the Python SDK after either language finishes. It reads Tangle usage for just those worker IDs and writes the records, usage, summary and homepage JSON to a new `report/` directory inside the journal. Repeating this command makes no model calls.

[Development pilots](harness-benchmark/records.jsonl) carry `phase: "pilot"` and are excluded, as are [later pilot reads](harness-benchmark/pilot-recovery.jsonl), [earlier replays](harness-benchmark/earlier-replays.jsonl), [control sandboxes](harness-benchmark/controls.jsonl), [SDK examples](harness-benchmark/examples.jsonl) and the [six December 4 observations](harness-benchmark/dec04.md).
