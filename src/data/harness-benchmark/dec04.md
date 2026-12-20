# Compare coding agents on three bug fixes

The December 4 recording contains six separate sandboxes. Claude Code and Codex each fixed the numeric flag, missing-name and UTC-day bugs in one turn with the same configured model. Each task has one binary observation per harness. There are zero follow-up rounds. These data cannot estimate a success rate or measure improvement across rounds.

Each row in [the dataset](dec04.json) reports the tagged check's verdict (1 for exit 0, otherwise 0), wall seconds spent in the SDK prompt call, and USD reported by that call. The grader ran in the edited workspace. The six check outputs and both eval summaries agree. The event IDs below locate the create, prompt and check calls in the pinned recording linked in the dataset.

| Harness | Numeric flag | Missing name | UTC day |
| --- | --- | --- | --- |
| Claude Code | 2 / 4 / 6 | 3 / 5 / 12 | 8 / 9 / 10 |
| Codex | 15 / 18 / 23 | 16 / 17 / 19 | 21 / 22 / 25 |

## Reproduce with the Sandbox SDK

The [recorded TypeScript example](../../examples/evals/compare-harnesses.mts) creates a sandbox from sandbox-demo for each task, selects the harness, sends the task with `box.prompt`, runs the tagged check with `box.exec`, and deletes the sandbox. The [raw recording](../runs/evals/compare-harnesses.json) includes the SDK versions, source digest and full check outputs. The example used the repository's default revision at create time and recorded nonzero model costs.

The [December 20 benchmark](../harness-benchmark.README.md) uses the same duration formula proposed in the original draft, with four rounds per agent and external scoring. Its results exclude these six recordings.
