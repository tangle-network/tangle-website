# Compare coding agents on three bug fixes

The December 4 recording contains six separate sandboxes. Claude Code and Codex each fixed the numeric flag, missing-name and UTC-day bugs in one turn with the same configured model. Each task has one binary observation per harness. There are zero follow-up rounds. These data cannot estimate a success rate or measure improvement across rounds.

Each row in [the dataset](harness-benchmark.json) reports the tagged check's verdict (1 for exit 0, otherwise 0), wall seconds spent in the SDK prompt call, and USD reported by that call. The grader ran in the edited workspace. The six check outputs and both eval summaries agree. The event IDs below locate the create, prompt and check calls in the pinned recording linked in the dataset.

| Harness | Numeric flag | Missing name | UTC day |
| --- | --- | --- | --- |
| Claude Code | 2 / 4 / 6 | 3 / 5 / 12 | 8 / 9 / 10 |
| Codex | 15 / 18 / 23 | 16 / 17 / 19 | 21 / 22 / 25 |

## Reproduce with the Sandbox SDK

The [recorded TypeScript example](../examples/evals/compare-harnesses.mts) creates a sandbox from sandbox-demo for each task, selects the harness, sends the task with `box.prompt`, runs the tagged check with `box.exec`, and deletes the sandbox. The [raw recording](runs/evals/compare-harnesses.json) includes the SDK versions, source digest and full check outputs. The example used the repository's default revision at create time and recorded nonzero model costs. For a fresh benchmark, pin the workload revision and bind the backend to a subscription or free-only connection before executing any prompt. Drop the row if that connection is unavailable.

## Multi-round workload for the next measurement

Use two deterministic tasks with room to improve. For both, give every harness the same ordered list of 80 positive job durations. Define duration at index i (0 through 79) as 1 + ((37i² + 19i + 53) mod 97).

- **Schedule jobs on seven workers.** Return seven lists of job indices, each index exactly once. Minimize the longest worker load. Report the maximum load in time units.
- **Pack jobs into batches.** Return lists of indices covering every job exactly once, with at most 100 time units in each batch. Minimize the number of batches. Report occupied batches.

Start each harness/task pair in a fresh sandbox. Use three turns in the same workspace. After each turn, save the submitted JSON and have an external grader recompute feasibility and the objective from the original durations. Return the measured value or first constraint violation as feedback. Keep invalid submissions, errors and quota stops as raw records, with no numeric objective for an invalid submission. Count distinct harness/model configurations, sandbox trajectories and scored turns separately. Neither task has measured rows yet.
