# 403 of 570 agents beat their first score

We ran **132 agents on each of three simulations**, with at least 100 active together on each task. Every one of these 396 workers ran six rounds in the same sandbox. Of those, 286 beat their first score at least once and 241 finished higher.

Including the initial group and an earlier traffic wave with 25 refused turns brings the total to 570 workers. **403 improved at least once, 333 finished higher, 37 tied and 122 finished lower** than they started. Another 78 lacked a score at one or both endpoints.

The [first study](../../harness-benchmark.README.md) had 115 optimal starts in 130 paired runs. This time **none of 544 scored first attempts was optimal**. In the three waves with six executions per worker, all 180 Codex workers finished higher. The other 12 harnesses shared a free model. Of their 162 runs with both endpoints, 61 finished higher and 74 finished lower.

[Study data](../../harness-benchmark.json) · [Every assignment and turn](records.jsonl) · [Results by task, harness and wave](summary.json) · [Protocol](protocol.json) · [Python](../../../../scripts/harness-benchmark/climb/run.py) · [TypeScript](../../../../scripts/harness-benchmark/climb/run.mts)

## What ran on December 20, 2026

A worker is a fresh agent instance in one Tangle sandbox on one task. The study used 13 harnesses, two model routes and two existing ChatGPT subscriptions. The counts below overlap. The original schedule comprised 42 workers in the initial group and 132 more per task. We recorded a [change to the schedule](protocol.json) after the service refused requests in the traffic wave. We kept that wave and ran traffic once more with the same pacing as audio and bakery.

| Workers included | Workers | Peak at once | Elapsed | Compute | Six executions | All six scored | Ever improved | Finished higher / paired |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| All measured workers | 570 | 145 | 46m 53.008s | $2.68489 | 555 | 346 | 403 (70.7%) | 333 / 492 |
| Original schedule | 438 | 145 | 33m 54.249s | $2.04015 | 423 | 234 | 314 (71.7%) | 258 / 369 |
| Three paced waves | 396 | 142 | 37m 07.121s | $2.05208 | 396 | 273 | 286 (72.2%) | 241 / 342 |

Improvement means a strict gain over round one at least once in rounds two through six. The percentages divide by every worker, including those with missing scores. Of the 542 who could be compared, 403 improved (74.4%). We use the actual final submission for the endpoint comparison. Scores fell in 644 of 2,187 adjacent scored pairs. Missing rounds stay blank. A tie for best goes to the earliest round, counting from one.

The paced waves each used 60 Codex workers split evenly across two logins and six workers on each of the other 12 harnesses. All 2,376 turns had an execution receipt and 2,098 scored. Each row below covers **132 agents on that task**. First and best are medians for the same comparable workers. The final four columns compare round six with round one.

| Task | Comparable | First | Best | Median round of best | Improved | Higher | Tied | Lower | Missing |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Traffic, requests/s | 127 | 42.00 | 200.73 | 4 | 89 (67.4%) | 75 | 10 | 38 | 9 |
| Audio, % of coherent energy | 129 | 19.05 | 31.75 | 4 | 94 (71.2%) | 81 | 13 | 21 | 17 |
| Bakery, USD/day | 120 | 243.90 | 413.21 | 5 | 103 (78.0%) | 85 | 4 | 15 | 28 |

We counted concurrent executions from the client's receipt of admission to the earliest observed submission, completion or stream end. Intervals exclude the right endpoint. They include model and tool waits. Staging and idle sandboxes do not count. The combined peaks include overlapping waves. The first interval at the peak lasted 14 ms for all workers and 70 ms for the paced waves. Each interval below has a fixed set of 100 workers from all 13 harnesses **still on round one** for the entire interval. The [overlap calculation](../../../../scripts/harness-benchmark/climb/results.py) also reports the first peak, harness counts and total time above the threshold.

| Paced task | Peak, any round | At least 100, total | Peak in R1 | Fixed group of 100 in R1, UTC | Duration |
| --- | ---: | ---: | ---: | --- | ---: |
| Traffic | 126 | 4.858s | 126 | 06:38:46.817–06:38:50.809 | 3.992s |
| Audio | 128 | 3.562s | 126 | 06:16:48.262–06:16:50.329 | 2.067s |
| Bakery | 115 | 3.216s | 115 | 06:24:26.140–06:24:28.670 | 2.530s |

The [summary](summary.json) lists each group under `concurrent_workers`, keyed by worker ID, with its interval under `first_round_concurrency`. Some agents finished round one before other agents began. These groups establish overlap. The outcome tables keep all 132 workers in each paced wave to avoid selecting on response time.

## Where the gains came from

Across all waves, all 246 Codex workers improved and all 244 with both endpoints finished higher. On the free route, 157 of 324 improved at least once. Of 248 paired runs on that route, **89 finished higher, 37 tied and 122 finished lower**.

A worker can improve once and stop making progress. Among 346 runs with all six scores, 216 set at least two strict new highs after round one. Another 37 improved once. Of the 216, 185 used the plan and 31 used the free model. Across all 570 workers, 289 had beaten round one by their second try, 329 by their third, 365 by their fourth, 388 by their fifth and 403 by their sixth.

The table follows the **same complete runs** through each round of the three paced waves. Each value is the median actual score for that round. The free model had far fewer complete runs, and its medians fell from the first round to the last on traffic and audio.

| Route and task | Complete | R1 | R2 | R3 | R4 | R5 | R6 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Plan, traffic | 60 | 42.00 | 209.44 | 231.00 | 234.78 | 235.76 | 236.52 |
| Plan, audio | 60 | 17.86 | 88.49 | 86.71 | 91.67 | 92.66 | 92.46 |
| Plan, bakery | 60 | 243.90 | 476.56 | 504.54 | 519.18 | 522.14 | 523.45 |
| Free, traffic | 52 | 42.00 | 16.45 | 17.50 | 20.48 | 18.09 | 18.59 |
| Free, audio | 22 | 31.35 | 25.79 | 28.97 | 26.79 | 30.95 | 24.60 |
| Free, bakery | 19 | 245.70 | 226.54 | 245.70 | 246.24 | 230.59 | 245.70 |

In these paced waves, 173 of 180 complete plan runs and 18 of 93 complete free runs set at least two new highs. These repeated gains are an additional descriptive check. The preselected outcome counts any strict improvement.

Six attempts alone can give a better best score. Within each harness and task, we computed the exact probability that the best of six different valid first attempts beats the first one, sampling without replacement. We weighted each probability by the number of complete runs in that group. The comparison requires six valid starts. [The calculation](../../../../scripts/harness-benchmark/climb/results.py) retains ties.

| Complete runs with enough starts | Observed improvement | Expected from fresh starts |
| --- | ---: | ---: |
| Plan, all waves | 192 / 192 (100%) | 45.8% |
| Free, all waves | 61 / 154 (39.6%) | 41.5% |
| Plan, paced waves | 180 / 180 (100%) | 47.1% |
| Free, paced waves | 35 / 90 (38.9%) | 34.8% |

The free-route comparison changes direction between these views. Three complete free runs lacked enough valid starts in the paced group. Completion selects for workers that reliably write files. The reference uses recorded starts, with no randomized no-feedback group. The evidence supports improvement on these instances, especially on the plan route. Shared models and logins, uneven replication and missing scores preclude a general harness ranking or a causal claim about feedback.

## Every harness and task

Each cell gives **median first → median best · median round of best · improved / assigned** across all waves. The first two medians use workers with a first and a later score. The round uses every worker with a numeric score. The [summary](summary.json) includes both denominators, the gain distribution, six-round medians for complete runs, final results, score coverage and a separate table for the paced comparison. The [individual trajectories](../../harness-benchmark.json) include all six scores and the exact best round.

| Harness | Traffic | Audio | Bakery |
| --- | --- | --- | --- |
| Codex | 42 → 236.19 · R6 · 122/122 (100%) | 17.86 → 93.65 · R5 · 62/62 (100%) | 243.9 → 523.59 · R6 · 62/62 (100%) |
| OpenCode | 42 → 42 · R1 · 4/13 (30.8%) | 31.35 → 31.35 · R4 · 4/7 (57.1%) | 245.7 → 254.35 · R4 · 5/7 (71.4%) |
| Pi | 42 → 42 · R1 · 1/13 (7.7%) | 31.35 → 31.35 · R1 · 3/7 (42.9%) | 210.64 → 246.29 · R5 · 7/7 (100%) |
| Prime Agent | 40 → 64.71 · R4 · 12/13 (92.3%) | 25.2 → 38.1 · R2 · 3/7 (42.9%) | 227.57 → 250.64 · R2 · 3/7 (42.9%) |
| Hermes | 41.18 → 70 · R4 · 11/13 (84.6%) | 23.81 → 29.37 · R2 · 4/7 (57.1%) | 244.06 → 288.35 · R5 · 5/7 (71.4%) |
| NanoCode | 33 → 55 · R4 · 3/13 (23.1%) | 20.24 → 22.22 · R2 · 3/7 (42.9%) | 240.78 → 240.78 · R2 · 0/7 (0%) |
| OpenClaw | 42 → 42 · R1 · 5/13 (38.5%) | 31.35 → 31.35 · R1 · 2/7 (28.6%) | 231.49 → 251.18 · R4 · 6/7 (85.7%) |
| Factory Droid | 42 → 42 · R1 · 5/13 (38.5%) | 31.35 → 31.35 · R1 · 2/7 (28.6%) | 245.7 → 250.69 · R5 · 6/7 (85.7%) |
| Grok | 42 → 42 · R1 · 5/13 (38.5%) | 31.35 → 38.89 · R6 · 6/7 (85.7%) | 200.92 → 245.7 · R1 · 3/7 (42.9%) |
| Exo | 42 → 42 · R1 · 0/13 (0%) | 31.35 → 31.35 · R1 · 0/7 (0%) | 255.45 → 255.45 · R1 · 2/7 (28.6%) |
| ACP (Hermes) | 37.09 → 70 · R2 · 10/13 (76.9%) | 20.24 → 21.43 · R3 · 7/7 (100%) | 245.7 → 272.68 · R4 · 5/7 (71.4%) |
| Kimi Code | 41.18 → 42 · R1 · 3/13 (23.1%) | 23.41 → 31.35 · R1 · 3/7 (42.9%) | 227.82 → 249.26 · R5 · 6/7 (85.7%) |
| Claude Code | 42 → 42 · R1 · 5/13 (38.5%) | 25.79 → 31.35 · R1 · 3/7 (42.9%) | 202.54 → 241.41 · R5 · 5/7 (71.4%) |

<details>
<summary>Only the three paced waves, with six executions per worker</summary>

| Harness | Traffic | Audio | Bakery |
| --- | --- | --- | --- |
| Codex | 42 → 238 · R6 · 60/60 (100%) | 17.86 → 93.45 · R5 · 60/60 (100%) | 243.9 → 523.59 · R6 · 60/60 (100%) |
| OpenCode | 42 → 42 · R1 · 1/6 (16.7%) | 31.35 → 31.35 · R2.5 · 3/6 (50%) | 245.7 → 255.15 · R3 · 4/6 (66.7%) |
| Pi | 39.38 → 42 · R1 · 1/6 (16.7%) | 27.58 → 31.35 · R1 · 2/6 (33.3%) | 210.64 → 245.85 · R5 · 6/6 (100%) |
| Prime Agent | 42 → 152.9 · R4 · 5/6 (83.3%) | 31.35 → 31.35 · R1.5 · 2/6 (33.3%) | 210.64 → 245.7 · R2 · 2/6 (33.3%) |
| Hermes | 42 → 67.2 · R3 · 5/6 (83.3%) | 23.81 → 27.78 · R1.5 · 3/6 (50%) | 243.6 → 280.37 · R4.5 · 4/6 (66.7%) |
| NanoCode | 33 → 45 · R3.5 · 2/6 (33.3%) | 20.24 → 21.23 · R2 · 2/6 (33.3%) | 240.78 → 240.78 · R2 · 0/6 (0%) |
| OpenClaw | 42 → 42 · R1.5 · 2/6 (33.3%) | 31.35 → 31.35 · R1 · 2/6 (33.3%) | 141.09 → 254.84 · R4 · 5/6 (83.3%) |
| Factory Droid | 42 → 49.42 · R1.5 · 3/6 (50%) | 31.35 → 31.35 · R1 · 2/6 (33.3%) | 207.44 → 249.86 · R5 · 5/6 (83.3%) |
| Grok | 42 → 56 · R1 · 2/6 (33.3%) | 31.35 → 39.29 · R6 · 6/6 (100%) | 223.31 → 248.78 · R2 · 3/6 (50%) |
| Exo | 42 → 42 · R1 · 0/6 (0%) | 31.35 → 31.35 · R1 · 0/6 (0%) | 255.45 → 255.45 · R1 · 1/6 (16.7%) |
| ACP (Hermes) | 37.5 → 62.5 · R2 · 5/6 (83.3%) | 20.24 → 21.43 · R3.5 · 6/6 (100%) | 233 → 260.44 · R4.5 · 4/6 (66.7%) |
| Kimi Code | 41.59 → 42 · R1 · 1/6 (16.7%) | 21.83 → 31.35 · R1.5 · 3/6 (50%) | 202.25 → 246.33 · R4 · 5/6 (83.3%) |
| Claude Code | 42 → 42 · R1 · 2/6 (33.3%) | 24.8 → 27.58 · R3 · 3/6 (50%) | 209.94 → 251.32 · R4.5 · 4/6 (66.7%) |

</details>

All 39 combinations had a comparable run in both views. Three had no observed improvement. Only one NanoCode bakery run had a first and a later score. Across all waves, Exo had 13 comparable traffic runs and seven comparable audio runs.

Two [traffic records](records.jsonl) show why the definitions matter. The Codex run `p00-codex-a-traffic` scored 42 → 209.44 → 231 → 229.25 → 235.76087 → 238. It slipped in round four and reached the maximum in round six. The Hermes run `p00-hermes-traffic` scored 42 → 55 → 24.2 → 21.45 → 25.3 → 13.75. It improved in round two and finished below its start.

## Headroom and scoring

The [calibration gate](calibration.json) required at least three valid first scores among five pilots per task and a median no greater than 70% of the feasible maximum. Each pilot group included two Codex logins, Pi, Prime and NanoCode. We recorded the [selection rules](protocol.json) at 06:01:55.055 UTC. Round one of the final pilot passed at 06:03:07.465, before measurement started at 06:03:10.565. Later pilot turns continued separately. None of the 45 pilot workers entered the measured sample.

| Task | Valid first scores | Median first | Feasible maximum | Ratio | Best measured | Distinct measured scores |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Traffic | 5 / 5 | 42 | 238 | 17.65% | 238 | 284 |
| Audio | 4 / 5 | 23.015873 | 100 | 23.02% | 96.825397 | 73 |
| Bakery | 5 / 5 | 210.639726 | 524.572603 | 40.15% | 524.463014 | 465 |

Each [simulator](../../../../scripts/harness-benchmark/climb/objectives.py) scores six integer controls from 0 to 100. Higher scores win. The scores are real-valued objectives on finite grids, rounded to six decimal places. We checked [feasible solutions, perturbations and invalid inputs](fixtures.json) with both graders. The agents saw the problem and feedback but never received the reference inputs in their workspace.

- **Traffic.** Weights set the shares of requests sent to six servers. Throughput stops at the first saturated server. Total capacity bounds throughput, and weights proportional to capacity attain that bound. The agent sees per-server utilization rounded to five percentage points. Fifty workers reached the maximum.
- **Audio.** Six 14 ms rectangular pulses arrive with different hidden lags. The score is the energy of their sum divided by the energy of six perfectly aligned pulses, expressed as a percentage. Every pair overlaps most at alignment, which feasible delays achieve. The agent sees arrival offsets from the mean rounded to 5 ms.
- **Bakery.** Six daily quantities stay fixed for a synthetic 365-day demand trace. A sale earns $4. Baking costs $1.50 per item, including unsold items. Daily profit is averaged over the trace. With no shared constraint, enumerating 101 quantities per product gives the global maximum. The agent sees the fraction of days with unmet demand by product.

## What changed and what failed

Each worker started with the same [workspace](../../../../scripts/harness-benchmark/climb/experiment.py) at `5d862346205489d5e56367b75b5b15086a561da3`. Each turn used a new prompt session in the same sandbox. The next prompt contained the previous decision and score or failure, the best score and file so far, simulator feedback and a request to beat the best. We did not assume private chat memory carried over.

The [controller](../../../../scripts/harness-benchmark/climb/live.py) captured the first nonempty regular file it observed for that round, including a final read at stream end. It read up to 129 bytes to enforce a 128-byte limit. After a submission the controller interrupted any still-running execution. That explains 2,791 valid grades with an abort event. Eight more timed-out turns had valid files. We retained invalid decisions and removed identifying details from service diagnostics. A null in the record means the controller had no numeric result for that turn.

- **Tool syntax.** In the first study NanoCode scored 0/60. All 25 repeated rejections in that lane reported JavaScript parse or reference errors. Prime scored 1/60, with 51 timeouts and eight streams without a terminal event. The first pilot's shell template yielded 65/90 scores. Native tool templates yielded 77/90, but some workers wrote the literal placeholders. The final instruction named the tool and omitted the template (79/90). In measurement, NanoCode scored 74/162 and Prime 103/162. Both scored on all three tasks. Of NanoCode’s 53 remaining repeated rejections, 48 reported a JavaScript syntax error and four reported an undefined reference. Prime still had 48 timeouts without scores.
- **Time budget.** We requested 150 seconds per turn, up from 90. The controller first observed 83 valid files after 90 seconds from admission, including 20 from Prime and five from NanoCode. All measured numeric files were observed within 150 seconds of admission. A file's observed time can lag its write. Tasks, prompts and traffic also changed, so the budget's individual effect is unknown.
- **Pacing.** The first traffic wave lost 25 of 792 slots to HTTP 429 responses before execution, affecting 15 workers. It had 61 unscored timeouts. We released first turns together, spaced later dispatches by 0.5 seconds, backed off only on confirmed pre-execution refusals and retried failed reads. The traffic repeat had zero pre-execution refusals and 11 unscored timeouts. Scores rose from 680 to 757 and complete runs from 48 to 112. The comparison was sequential, with different load and a narrower Grok proxy policy. The number improving fell from 91 to 89.
- **Missing results.** Of 3,420 slots, 3,395 had execution receipts and 2,988 scored. The 432 nulls comprised 279 timeouts, 75 repeated tool failures, 29 invalid decisions, 25 refusals, ten streams without a terminal event, eight aborts, four failures, one harness exit and one failed read. A later read recovered [one score of 231](late.jsonl). We checked it separately and left the original null in place.

We also ran a [separate test](../../../../scripts/harness-benchmark/climb/tool_check.py) after measurement. We shuffled 36 assignments with a fixed seed, using three workers per task for each instruction and harness. Each worker kept one instruction for all six rounds. Replacing the last line with a one-line example yielded fewer valid files on both harnesses.

| Harness | Instruction | Scored / 54 | Timeouts | Repeated tool failures | Other misses |
| --- | --- | ---: | ---: | ---: | ---: |
| NanoCode | Short | 24 | 10 | 20 | 0 |
| NanoCode | Example | 20 | 18 | 16 | 0 |
| Prime | Short | 39 | 14 | 0 | 1 failure |
| Prime | Example | 23 | 30 | 0 | 1 invalid file |

The example reduced repeated tool failures on NanoCode by four, while timeouts rose by eight. Each group had just nine workers, with dependent rounds within each worker. The live examples keep the shorter instruction. These 216 slots stay outside the measured totals.

## Cost, routes and verification

Wall time runs from the first measured worker's start through the last deletion check. The [hourly Sandbox bill](usage.json) includes setup, staging, execution and waiting for all 570 workers. The 3,385 individual turn meters overlap the bill. The remaining 35 slots have null turn costs, including the 25 refusals before execution. The totals exclude plan fees, pilots, diagnostics, examples, probes and verification sandboxes. Every sandbox had a $0.08 cap and a deletion check by ID.

The [manifests](manifests.json) include 16 placements refused before a sandbox was issued and one HTTP 502 during initialization. The latter sandbox cost $0.00006465 and never ran a prompt. Only these 17 empty placements received replacements, identified by `fill-` IDs. [Setup receipts](setup.jsonl) also retain interrupted probe setup, the compiler check and an unsuccessful proxy check.

The [registry](https://sandbox.tangle.tools/harnesses.json), [Router catalog](https://router.tangle.tools/v1/models) and [billing evidence](billing.json) identify the routes. We verified the requested grant, effective model and a file write before measurement. Codex used `gpt-6.2-astra` on two ChatGPT logins. The other harnesses used `scaledown/toolcall:free` with a free-only allowlist. ACP defaults to Hermes. The Claude, GLM and Kimi plans were exhausted. Grok used the free model because the plan route was unsupported. Cursor and Amp required vendor routes without usable plan logins. NanoClaw required Docker, which the sandbox refused.

The scoped Router ledger shows **$0 charged** on 10,209 requests, including 732 errors. It includes probes and separate checks. One Grok image tool request returned HTTP 503 with zero tokens and zero customer and upstream cost. Its proxy was limited to text and model lookup paths before the traffic repeat. No paid fallback supplied a result.

A [second grader](../../../../scripts/harness-benchmark/climb/independent.mjs) in a fresh isolated sandbox received just task IDs and captured decision files, including nulls. It computes reciprocal load, sums audio samples and accounts for daily cash flows in cents. [All 3,931 classifications and 3,340 numeric grades matched](replay.json). Numeric grades include 2,988 measured submissions, 221 pilots, 106 tool checks, 24 [SDK example turns](examples.jsonl) and one late file. The Python audit also grades the TypeScript examples independently.

## Reproduce

Run these commands from the repository root. The [offline audit](../../../../scripts/harness-benchmark/climb/audit.py) needs only [Python 3.11+](https://docs.python.org/3.11/). The TypeScript cross-check runs with [Node 22.24](https://nodejs.org/dist/v22.24.0/) and uses no SDK credentials.

```sh
python3 scripts/harness-benchmark/audit.py
python3 scripts/harness-benchmark/climb/audit.py
node --experimental-strip-types scripts/harness-benchmark/climb/parity.mts
python3 scripts/harness-benchmark/climb/report.py /tmp/climb-report --csv
```

The optional `--csv` flag writes `climb-runs.csv` with all six scores, the first round of the best score, the count of new highs and the bill for every worker. A `1` in `concurrent_round` identifies workers in the fixed first-round groups. The second table, `climb-by-agent.csv`, has 39 rows per cohort. Shares use a scale of 0 to 1. Missing values are empty.

The six original fields in [the website data](../../harness-benchmark.json) remain intact. The second entry is `climb`. Join its `runs` and `trajectories` on sandbox ID. Read `cohorts.paced` for the balanced comparison and `by_agent_task` for all measured runs. In the [summary](summary.json), `paced_by_agent_task` covers only the balanced comparison. `new_best_rounds` lists strict new highs after round one when comparison is possible. The six entries in `complete_new_best_counts` count complete workers with zero through five such gains. The [original controller](https://github.com/tangle-network/tangle-website/blob/f9646cf096bfc818c381a3dad901dd35cde219fd/scripts/harness-benchmark/climb/live.py) and [paced controller](https://github.com/tangle-network/tangle-website/blob/756332931586671073f45c252e725c0d4fc047e1/scripts/harness-benchmark/climb/live.py) preserve the two measurement protocols.

Live commands create billable sandboxes. Use [tangle-sandbox 0.1.14](https://pypi.org/project/tangle-sandbox/0.1.14/) or [@tangle-network/sandbox 1.0.1137](https://www.npmjs.com/package/@tangle-network/sandbox/v/1.0.1137). Supply `TANGLE_API_KEY` from a secret manager. Each of `CODEX_LOGIN_A` and `CODEX_LOGIN_B` is a reference like `{"account":"<account>","secretEnv":"<secret name>","format":"bundle"}` to a different ChatGPT login stored in Sandbox. `ROUTER_FREE_SECRET` names a Router bearer proxy restricted to free models and text endpoints. Keep values outside the checkout.

```sh
python3 scripts/harness-benchmark/climb/run.py codex-a bakery
node --experimental-strip-types scripts/harness-benchmark/climb/run.mts opencode traffic
python3 scripts/harness-benchmark/climb/replay.py
```

Choose one SDK and use `fleet` in place of the row and task to repeat the 15-worker gate and three paced 132-worker assignments. Both programs probe the requested routes, journal under a fresh `decisions-*` directory and verify deletion. Use `python3 scripts/harness-benchmark/climb/run.py tool-check` for the separate submission check. Capacity, model availability, scores and costs can vary.
