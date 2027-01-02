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
| `pnpm check:drift` | counts of colours, text sizes and shared-part overrides written by hand, against the most allowed in `drift-baseline.json`; `pnpm verify` runs it |
| `pnpm check:blog` | blog frontmatter and editorial rules |
| `pnpm check:examples` | the home page's programs, `src/examples/*/*.mts` and every `ts` fence in a blog post against the published `@tangle-network/sandbox`, `@tangle-network/agent-eval`, `@tangle-network/agent-runtime`, `@tangle-network/agent-provider-*`, `computesdk` and `@computesdk/e2b` types |
| `pnpm check:python` | the Python examples against the published SDKs |
| `pnpm check:runs` | replay a synthetic team stream and validate each dated production recording against its source, SDK calls, exit status and nested agent outcomes. Every `NO_RUN` entry has a reason and must have no recording. |
| `pnpm pull:benchmarks` | refreshes `src/data/benchmarks/sandbox.json` from the production facts feed and the public ComputeSDK board; `/benchmarks` prints that snapshot |

A page takes its colours from the names in `src/styles/site.css` and `src/styles/global.css`, and its text sizes from Brand's `--font-size-*` steps.
When a count in `check:drift` falls, write the lower number into `drift-baseline.json`.
Five of the tool's rules are left out of that file because this site breaks them by design: a page may name its own layout variables (`css_var_defs`), has its own `h1` (`page_heading`), uses `Select` directly (`primitive_control_composition`), and builds tabs and copy buttons from plain `<button>` elements (`native_control`, `nav_row_hand_painted`).
A rule missing from the file is reported and never fails, so do not use `--update-baseline`, which writes all of them back.

## Example recordings

The Play button replays saved output. `pnpm verify` runs `pnpm check:runs` offline on every release. It checks the example source and replays scripted events without a model. Saved results keep their original dates and never expire. A missing, mismatched, undated, future-dated or failed record still fails verification.

A real recording requires an approved use outside CI. Decide what the work should accomplish and how to judge the result. Capture the named example with `scripts/record-examples.mts subject/idea` on an authorized host, pass the dedicated key on stdin, review the output and submit the dated record through the normal PR process. Never put a synthetic transcript in `src/data/runs`.

## Deploy

Merging to `master` runs `.github/workflows/deploy.yml`.
Before the deploy it runs `pnpm verify`, then what a visitor does in four browsers (`pnpm check:editor`) beside every page's frame at five widths (`pnpm check:frame`).
It deploys `dist/client` to the `tangle-website` Pages project, and then `pnpm check:served` waits until the site serves that commit and its homepage and one example work.
Publishes run one at a time, in the order they came, and none is dropped. After several quick merges, check that the site serves the newest commit.
To take a faulty change back, revert its pull request: the site serves the revert about five minutes after its merge.
[Put the previous version back](.github/workflows/restore.yml) is faster when the revert is not ready: run it by hand from `master`, and the site changes about a minute after it starts. Then merge the revert before anything else, because every other merge publishes the fault again.
It waits behind a publish that is running or waiting; cancel one that should not finish. Without a commit it takes the publish before the one the site serves when it starts. So name the commit if a publish is running or waiting, or after an earlier undo. “Only say which version” and the [list of deploys](https://github.com/tangle-network/tangle-website/actions/workflows/deploy.yml) help you find it.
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
