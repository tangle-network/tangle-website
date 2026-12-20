# tangle-website

Source for [tangle.tools](https://tangle.tools): a static Astro site with React islands, served from Cloudflare Pages.

Before changing the company narrative, product hierarchy or primary entry paths,
read [Product direction](PRODUCT_DIRECTION.md). It separates the proposed
research/platform/deployment story from current capability and launch claims.
It does not authorize an automatic rebrand or replacement of working copy.

## Develop

```sh
pnpm install
pnpm dev      # http://localhost:4321
pnpm build    # static output in dist/client
```

Pages live in `src/pages`, blog posts in `src/content/blog`, and the benchmark snapshot in `src/data/benchmarks`.
Brand tokens and shared components come from `@tangle-network/brand` and `@tangle-network/ui`.

## Checks

| Command | What it checks |
| --- | --- |
| `pnpm check:drift` | styling drift against `drift-baseline.json` |
| `pnpm check:blog` | blog frontmatter and editorial rules |
| `pnpm check:copy` | model-scored copy audit of the built pages (needs `pnpm build` and a router key) |
| `pnpm check:models` | references to deprecated model names |
| `pnpm check:examples` | the home page's `src/examples/*/*.mts` against the published `@tangle-network/sandbox`, `@tangle-network/agent-eval`, `@tangle-network/agent-runtime`, `@tangle-network/agent-provider-*`, `computesdk` and `@computesdk/e2b` types |
| `pnpm check:runs` | replay a synthetic team stream and validate each dated production recording against its source, SDK calls, exit status and nested agent outcomes. Every `NO_RUN` entry has a reason and must have no recording. |
| `pnpm pull:benchmarks` | refreshes `src/data/benchmarks/sandbox.json` from the production facts feed and the public ComputeSDK board; `/benchmarks` prints that snapshot |

## Example recordings

The weekly `record` job in `.github/workflows/collect-status.yml` has read-only access. It replays scripted events in memory and checks the existing records without running any example or changing its date. A recording older than 30 days is flagged for review. It remains historical evidence while its executable source matches. A missing, mismatched, undated, future-dated or failed record still fails verification.

A real recording requires an approved use outside CI. Decide what the work should accomplish and how to judge the result. Capture the named example with `scripts/record-examples.mts subject/idea` on an authorized host, pass the dedicated key on stdin, review the output and submit the dated record through the normal PR process. Never put a synthetic transcript in `src/data/runs`.

## Deploy

Merging to `master` runs `.github/workflows/deploy.yml`.
That workflow builds with the commit SHA, runs `pnpm check:version` against it, and deploys `dist/client` to the `tangle-website` Pages project.
The website maintainers own the [five-minute endpoint sampler](.github/workflows/status-feed.yml).
It uses the repository’s built-in token and a standard Ubuntu runner, which costs $0 in this public repository.
A Cloudflare Worker with KV could also fit its [free allowance](https://developers.cloudflare.com/kv/platform/pricing/),
but would require a Worker, a namespace and deploy access for both. The repository already has the
runner, storage and publication permissions for this feed.
The schedule starts at minute 2 to avoid the top of the hour. GitHub can delay or drop scheduled jobs during high load.
[Runner pricing](https://docs.github.com/en/billing/concepts/product-billing/github-actions) · [Schedule behavior](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)

Each run appends the measured HTTP result, time and latency to the `status-data` branch.
The public manifest pins one immutable data commit. The seven-day view reads at most two UTC-week files,
and zooming to 90 days reads the other overlapping weeks. Completed checks retain their millisecond timestamps.
The [six-hour snapshot workflow](.github/workflows/collect-status.yml) continues to supply the shared site footer and the
server-rendered status page. The sampler imports those observations when the snapshot changes.

Agent instructions are in [AGENTS.md](AGENTS.md).
