# Five tasks in 280 sandboxes

[The home dataset](harness-benchmark.json) is the public projection from the
[measurement branch at e55459be](https://github.com/tangle-network/tangle-website/blob/e55459bee5fb6440ba294dbd53764b1cd49524b9/src/data/harness-benchmark.README.md).
That revision contains the Python and TypeScript programs, inputs, billing
records, independent replay and measurement audit. The JSON also pins the raw records.
[The matching summary](harness-benchmark/summary.json) supplies the four
proved minima and the number of paired sandboxes already at the minimum
in the first round. Update both projections from the same commit.

Each row in `runs` describes one round. Group by sandbox, within a single task
and agent. All five objectives are minimized. Compare the actual scores in
rounds 1 and 4. A missing endpoint belongs in the unpaired group. Never fill
it with a previous score or zero.

Of 280 sandboxes, 130 scored both endpoints. Two improved, 126 tied and
two regressed. 115 of those 130 started at a proven minimum. Runs use
different models and sample sizes, so these counts cannot rank the agents.
