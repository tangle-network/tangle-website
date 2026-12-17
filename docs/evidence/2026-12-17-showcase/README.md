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

- Template hand-off: the button goes to `https://cloud.tangle.tools/workflows/new?template=<id>`.
- Why Tangle: price bars use the live rate card and the rival prices in `rival-facts.ts`, dated 2026-12-15, each linked
  to its source. Vercel is shown at 25% busy CPU. The rates need rechecking on ship day.
- Zero-balance and no-auto-top-up claims were left out because nothing in the repo or docs states them.

## Pricing

- One shared source: `plans.mjs`, `plan-limits.mjs`, `first-topup.mjs`, `home/price.ts` and `data/price-chart.ts`.
- The estimate calculator is `pricing/Estimate.tsx` (brand Select, Slider and SegmentedControl in the light theme). A
  month is 30 days; the total is the larger of the plan fee and usage.
- "Your bill can’t run away" uses `public/runs/` cap-receipt.json.
- The questions are facts from docs.tangle.tools/sandbox/cost and the served limits.
