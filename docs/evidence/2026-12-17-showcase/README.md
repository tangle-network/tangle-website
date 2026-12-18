# Home and /pricing redesign (v2.1), evidence

Branch `redesign/showcase-1216`, PR #846. Draft; nothing here is approved to merge.

This replaces the step 1 showcase. The scroll-pinned showcase and its chapter rail are gone. The home page is seven
sections and /pricing is rebuilt on the same components.

## Checks

- Recorded in the PR comment for each head sha. Not browser-tested from the box that built this; the 1440, 390 and
  reduced-motion shots come from the Mac recipe.
- `scripts/check-plans.mjs` now checks the rendered plan component (`PlanTable.astro`) on the home page and /pricing:
  each plan's name, price, whole features and limit values against `plans.mjs` and the served plan limits. The old
  matrix check is removed with the matrix.

## v2.1 (round 4 fixes)

Truth first:

- Plan cards: the longest agent run is said once above the cards. No vCPU, memory or disk is printed until a
  production create shows nproc = 16 (board #11753). "Unlimited sandboxes" is held back (`HELD_BACK_FEATURES` in
  `plans.mjs`) and still checked against the catalog. `check:plans` fails if either appears on the home page or
  /pricing. The compare table and guides say Pro and Team's concurrency is not published yet.
- Harness grid: only harnesses whose registry capture is `ok:true` are shown, 12 today. Amp, NanoClaw, Cursor and Grok
  are left out; their logos are deleted.
- Recordings: each has a start and an end in `src/data/harnesses.ts`; the static frame is the end of the result. The
  terminal shows 24 rows from a per-recording `top` row. Windows and crops were chosen from per-second screens
  (`scripts/recordings/cast_report.py`) and are not browser-verified.
- /pricing questions: the stopped-machine answer is removed (the rate card lists volume storage at $0.05 per GB-month).
  "Is there free credit?" answers with what the first top-up buys, the same sum as the closer.
- Use cases: four identical cards, each a 16:10 screenshot with its text inside. All four screenshots are real
  outputs of the recorded festival-sites fleet run; there are no product screenshots on the box that built this.
  "Long jobs" says the longest run from the plan limits (6 hours).
- Estimator: the standard machine has 2 GB of disk in every size. It prints the hourly rate it uses, then one number,
  the plan it lands on and one line on E2B's rates.

Design:

- Integrations are one frame: three templates, the orbit lights the apps of the one picked, its three steps are drawn
  with those apps' logos, one button. Steps that come from a recorded run are checked against its workflow definition.
  The line on who holds customers' app logins restates the privacy policy ("Tangle stores OAuth tokens or API keys in
  encrypted form") and needs confirming.
- Why Tangle: three equal cards, one dated link each. The price chart caption is one line.
- /pricing: questions in two columns; a table under the bars of the rows a buyer checks, including longest run,
  sandboxes at once and free credit, where E2B and Daytona beat us.
- One footer (`Footer.astro`) on the home page and /pricing, with the trust row: SOC 2, status, About. The HIPAA line
  moved to /security.
- Hero: an eyebrow above the headline, and the install command stays on one line on phones.
- Links to /pricing all read "See all prices".

## Harness grid and terminal

- The grid lists the harnesses in `https://sandbox.tangle.tools/harnesses.json` whose capture is `ok`: 12 of 16 today.
  The heading count is read from that registry at build time.
- One terminal autoplays when it first enters the viewport. It never reads scroll, wheel or touch events
  (`pointer-events: none`). Clicking a logo plays that agent's recording. Reduced motion shows the last frame and a Play
  button. Phones and screens under 1000 px get a 13 px text view.
- Recordings are pinned in `public/recordings/agent-grid/` (16 Dec 2026 run: Claude Code, Codex, Kimi Code) and
  `public/recordings/harnesses/` (18 Nov 2026 catalog captures: OpenCode, Pi, Hermes and the headless runs). The window
  and speed for each are in `src/data/harnesses.ts`.
- Codex and Kimi Code play at 2×. Headless runs have long silent waits shortened to 1.2 s. Both are said in the proof
  line.

## Other sections

- Template hand-off: the button goes to `https://id.tangle.tools/app/workflows/new?template=<id>`.
- Why Tangle: price bars use the live rate card and the rival prices in `rival-facts.ts`, dated 2026-12-15, each linked
  to its source. Vercel is shown at 25% busy CPU. The rates need rechecking on ship day.
- Zero-balance and no-auto-top-up claims were left out because nothing in the repo or docs states them.

## Pricing

- One shared source: `plans.mjs`, `plan-limits.mjs`, `first-topup.mjs`, `home/price.ts` and `data/price-chart.ts`.
- The estimate calculator is `pricing/Estimate.tsx` (brand Select, Slider and SegmentedControl in the light theme). A
  month is 30 days; the total is the larger of the plan fee and usage.
- "Your bill can’t run away" uses `public/runs/` cap-receipt.json.
- The questions are facts from docs.tangle.tools/sandbox/cost and the served limits.

## v2.2 and v2.3 (one push)

Truth first:

- Plan wording: `FEATURE_WORDING` in `plans.mjs` prints "1 concurrent sandbox" as "1 sandbox at a time" and "Unlimited
  sandboxes" as "More than one sandbox at a time". `HELD_BACK_FEATURES` is gone; `check:plans` checks each card's text
  against the wording and still fails on the word "unlimited". The compare table, guides and llms-full say the same.
  The calculator says a paid plan is needed "to run more than one at a time" and never gives a limit.
- Integrations custody line: Privacy Policy section 4 (Connected Services), word for word, linked. "Tangle stores OAuth
  tokens or API keys in encrypted form. We use them only to perform integration actions requested by you or an app you
  authorized."
- /pricing questions added, each with its source: a stopped sandbox (30-day default, `deleteAfterStoppedSeconds`),
  leaving (Terms sections 6 and 10, Privacy Policy section 8), and Claude Code or Codex on your own plan (Tangle's Claude
  Code docs and the vendors' terms). Left out: unused credit and refunds. The Terms say only "All fees are
  non-refundable except as required by law or stated in a specific service agreement"; nothing in writing covers unused
  prepaid credit or expiry.
- Agent counts are read from the harness registry everywhere (12 today). No page, docs link or llms file in this repo
  types a count.

Design:

- Hero: no eyebrow. Subhead "Run Claude Code, Codex and N other coding agents ..." with N read from the registry. Under
  the buttons, three linked facts, each read at build time: median new-sandbox start and its date
  (`benchmarks/sandbox.json`), SOC 2 Type II (Trust Center), and the Hub catalog's app count.
- Terminals: nothing autoplays. The terminal opens on the result frame, the proof line states the run time (the
  recording's window less a headless run's quiet tail), links the run page for the 16 Dec recordings, and has Replay.
  Clicking a logo plays that recording once. The agent wall on the run page behaves the same.
- Run page `/runs/five-agents/`: the 16 Dec five-agent run (task, per-agent model, plan, run time, tests, cost, sandbox
  id, cast). The "See the run" card, the Evals card and the terminal proof line link to it.
- Use cases: three cards, same 16:10 dark frame: Claude Code's last frame (`TextReplay`), the Slack digest's three
  steps with logos, and the five-agent run as a still grid. No screenshots, no "Long jobs" until a four-hour run is
  recorded. `three-agents-one-brief.webp` is deleted.
- Harness grid: 6 columns, 2 rows (4 columns below 1100 px).
- "Every plan runs a coding agent for up to 6 hours" is in the plans paragraph (one `data-limit` cell per page).
- Calculator: a cap input; the result shows the expected month and the worst case at the cap, on a raised light panel
  with a dark total.
- Footer products: Sandbox, Router, Browser.
- Not browser-verified from this box (no browser, no installs): crops, the frame heights and the new panels.

## Copy pass (17 Dec, from `copy-pass.md`)

- Captions that narrated sourcing or method are gone; links sit on the claim. The one date left is the /pricing chart line.
- No "X of X": a tile, the run page and the wall say "All tests pass" (or "All 41 pass" in the run table); a partial result
  prints its fraction. The wall counts "N done" while playing and "Done" at the end.
- Numbers stay bound to their files. Words around them are checked at build: `WhyTangle.astro` fails the build unless
  Tangle is between a quarter and 0.4 of the cheapest rival ("A third of the price") and the Claude Code task cost
  between 0.15 and 0.25 cents ("a fifth of a cent"). `/pricing` fails unless the cap receipt shows every machine stopped
  and no overshoot. The cap paragraph says the bill "came to $1.00" (the receipt records $0.99997), not "exactly".
- Agents section: "Bring the agent you already use." The proof line is `Claude Code · 21 seconds` and Replay; the name
  links the run page for the 16 Dec recordings.
- /pricing: FAQ answers are plain sentences with links on the words; the cap section is the meter and one paragraph;
  the buyer table lost its caption; the estimator says what it would cost and what E2B would charge.

## Billing table (17 Dec, from `billing-table.txt` and `billing-facts-1217.md`)

- /pricing, "What am I billed for?": one table, `What you pay for | Price`. Machine rates come from
  `/v1/pricing/sandboxes` (`pools.general`), volumes and custom images from the same card (`volumeStorage`, `imageStorage`,
  `pullsFree`), data out from `/v1/pricing/egress` (per plan, through `src/data/billing.ts`). The build fails if a card
  stops saying what the words say, and if a plan's egress feature in `plans.mjs` differs from the egress card.
- Stopped machine and GPU rows use the wording the agent-container lead confirmed (checked against code, the rate card
  and the ledger). No default retention is printed. GPU limits (2 on Pro, 16 on Team) and the GPU row are typed, not read
  from a card: the sandbox rate card has no GPU fields.
- Left off on purpose: snapshot storage (free today, not confirmed intended), any Team discount.
- Not browser-verified from this box.

## Estimator compares equal work (17 Dec, from `calc-fix-1217.md`)

- When a cap stops usage, the capped month covers only part of the work, so the last line first says what the whole month
  costs here, then what E2B would charge: "Uncapped, this month costs $60.68 here. E2B would charge $199 for the same."
  Without a stop the line is unchanged. The sums moved to `estimate.mjs`; `scripts/estimate.test.mjs` (run by
  `check:plans`) pins 10 agents x 4 h x 30 days at a $30 cap: stopped, uncapped $60.68, E2B $198.72 (printed $199, the
  page's whole-dollar rule above $100).
