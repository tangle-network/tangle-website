# Six rounds in each sandbox

The homepage uses the [paced runs](https://github.com/tangle-network/tangle-website/tree/1ec9bb9b8be21d1eb5800b07a42c5ebc048c0d58/src/data/harness-benchmark/climb) from the December 20 measurement. The [snapshot](harness-benchmark.json) contains the pilot, the first traffic wave and other experiments as well. The display selects the three paced waves and their replacement placements in [climb-study.ts](climb-study.ts).

Each task used 132 sandboxes. Codex had 60 on two plan logins. The other harnesses had six apiece on a shared free model. All of these sandboxes ran all six turns. A turn could still fail to return a grade. The figures describe these tasks and services. They cannot separate the effects of the harness, model, login or feedback.

The first improvement count includes every assigned sandbox in its denominator. The final improvement count requires a grade at both endpoints. Score charts use the same group within each task and harness selection, requiring a grade on the first turn and at least one later grade. The best through a given round uses only observed grades up to that round. The cost histogram includes every selected sandbox, including runs with missing scores. Costs are compute only.

[Grading rules and execution code](https://github.com/tangle-network/tangle-website/tree/1ec9bb9b8be21d1eb5800b07a42c5ebc048c0d58/scripts/harness-benchmark/climb)
