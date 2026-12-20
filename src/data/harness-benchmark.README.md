# Control room benchmark

The [run report](https://github.com/tangle-network/tangle-website/blob/e55459bee5fb6440ba294dbd53764b1cd49524b9/src/data/harness-benchmark.README.md) links to the raw records, task inputs, graders, bounds, billing, and both ways to rerun the experiment. The checked-in JSON is identical to that revision on `data/harness-benchmark`.

One sandbox is one agent working on one task. Each row in `runs` is a round. The homepage groups rounds by sandbox before sending compact score arrays to the browser. Every objective is minimized. Compare the first and fourth rounds only if both scored. Never fill a gap with zero or a previous score. The models and sample sizes differ, so the display doesn't rank agents.

The Grok mark comes from [the Sandbox harness registry](https://github.com/tangle-network/agent-container/blob/ae555eef7a10267d871f00b406fc17f783bcdfd4/products/sandbox/web/public/img/harness/grok.svg).
