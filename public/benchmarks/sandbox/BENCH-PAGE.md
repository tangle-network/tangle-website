# Tangle Sandbox took 720 ms to run the first command at the median

**Production benchmark · Firecracker · December 15–17, 2026 · Tangle team**

Eight of ten verified starts returned a successful shell command within one second. Five more measurements lacked verification and are excluded. Once the shell is ready, a coding agent can run [for as long as you set](https://docs.tangle.tools/sandbox/limits), under a [hard dollar cap](https://docs.tangle.tools/sandbox/cost) on compute and Tangle Router calls together.

[Run your first Tangle sandbox](https://docs.tangle.tools/sandbox/quickstart) · [Reproduce the measurements](bench/METHOD.md)

## From create to exit code zero

We started the clock before asking Tangle to create a sandbox. We stopped it when the client got a successful exit from `true`. The [production feed](https://facts.tangle.tools/sandbox.json) extract has 15 distinct first-command measurements. Five had only unverified records. Here are all ten verified times in milliseconds.

```text
548   599   631   719   720   734   754   805   1,734   9,094
```

The fifth sorted observation gives the website’s nearest-rank median of **720 ms**. Averaging the middle pair gives 727 ms. Nine runs were in Europe. The US run took 1,734 ms. The slowest run took over nine seconds. Ten observations are too few for a reliable tail estimate. This measures a working shell. Repository cloning, model time and the correctness of a patch need their own checks.

| Production operation | Median | Slowest | Timed rows | EU / US |
|---|---:|---:|---:|---:|
| Create, mixed scenarios | 540 ms | 5,997 ms | 22 | 19 / 3 |
| Create through first command | 720 ms | 9,094 ms | 10 | 9 / 1 |
| Resume to running | 484 ms | 1,122 ms | 47 | 29 / 18 |

The create-only sample includes two scenarios that failed another check but returned a time. In the ten first-command rows, the create step alone had a median of 298 ms. Subtracting 540 from 720 would mix samples. Resume stops at running, before the file check.

## Keep a two-hour repair in one run

On [Tangle Pay as you go](https://tangle.tools/pricing/), a two-hour repair fits in one coding-agent run. You pay for usage from a prepaid balance, starting with a $5 top-up. A run stops after 1 hour unless you set a longer `ttlMs`, and that [has no upper limit](https://docs.tangle.tools/sandbox/limits).

**Which timer will interrupt the job?** For a developer planning two hours of uninterrupted work, E2B Hobby’s continuous sandbox runtime ends at **one hour** and Vercel Hobby’s sandbox session ends at **45 minutes**. These are published limits for the named plans, separate from the timings above. Tangle limits an agent run here. The other limits govern sandbox sessions. This comparison says nothing about total usage across sessions, paid upgrades or speed.

For a long run, set `ttlMs` and allow enough sandbox lifetime and budget. The default run limit and blocking prompt wait are each one hour. Use [streaming](https://docs.tangle.tools/sandbox/streaming) or [session messages](https://docs.tangle.tools/sandbox/sessions) for longer work. An exhausted budget can stop a job early.

## Give every pull request its own sandbox

**The [Tangle plan API](https://id.tangle.tools/v1/plans) lists 100 concurrent sandboxes on Pay as you go.** E2B Hobby lists 10. This is the limit to check when you want a separate sandbox for each open pull request.

At 04:59:19 UTC on December 18, 2026, the [recorded Pay as you go entry](bench/entitlement.json) gave `limits.concurrent` as 100. We used the plan API for this comparison. We did not run a 100-sandbox load test. Request rates, available capacity and funding affect how quickly jobs can start.

Plan sources checked December 18, 2026 — Tangle *Limits and timeouts*, Coding-agent runs. E2B *Billing & limits*, Hobby column, Max continuous runtime and Concurrent sandboxes. Vercel *Sandbox pricing and quotas*, Hobby column, Max Session Duration.

## Try a real repair under a $2 cap

[Download review.mjs](bench/review.mjs). Use a funded key with both Sandbox access and Tangle Router access to a coding model. The script asks OpenCode to fix a UTC date bug in an isolated Firecracker microVM. If the diff is nonempty and at most 64 KiB, the client saves it as `fix.patch`. It requests deletion even on failure.

The script checks `run.synthetic` and stops before reading a diff if an echo model answered. The same [API](https://docs.tangle.tools/sandbox/cloud-agents) runs Claude Code, Codex and Pi. The cap covers this sandbox’s compute and Tangle Router model calls. It excludes direct charges from other providers. Inspect and independently test the patch before using it.

## Reproduce the result

The [collector output](bench/collector.json) retained 861 of 1,037 observations across all operations. It excluded 161 unverified records, 12 disturbed observations and three client stalls. Our [CSV extract](bench/observations.csv) covers only the three operations shown. Filtering and deduplication leave 79 timings. The [replay script](bench/public.py) checks the source hashes, recomputes the table and counts results within your deadline.

[Get the method and customer harness](bench/METHOD.md) · [Start with Tangle](https://docs.tangle.tools/sandbox/quickstart)
