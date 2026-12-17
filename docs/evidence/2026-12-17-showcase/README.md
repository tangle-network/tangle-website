# Home and /pricing redesign (v2), evidence

Branch `redesign/showcase-1216`, PR #846. Draft; nothing here is approved to merge.

This replaces the step 1 showcase. The scroll-pinned showcase and its chapter rail are gone. The home page is seven
sections and /pricing is rebuilt on the same components.

## Checks

- Recorded in the PR comment for each head sha. Not browser-tested from the box that built this; the 1440, 390 and
  reduced-motion shots come from the Mac recipe.
- `scripts/check-plans.mjs` now checks the rendered plan component (`PlanTable.astro`) on the home page and /pricing:
  each plan's name, price, whole features and limit values against `plans.mjs` and the served plan limits. The old
  matrix check is removed with the matrix.

## Harness grid and terminal

- The grid lists every harness in `https://sandbox.tangle.tools/harnesses.json`: 16 today. The heading count is read
  from that registry at build time.
- One terminal autoplays when it first enters the viewport. It never reads scroll, wheel or touch events
  (`pointer-events: none`). Clicking a logo plays that agent's recording. Reduced motion shows the last frame and a Play
  button. Phones and screens under 1000 px get a 13 px text view.
- Recordings are pinned in `public/recordings/agent-grid/` (16 Dec 2026 run: Claude Code, Codex, Kimi Code) and
  `public/recordings/harnesses/` (18 Nov 2026 catalog captures: OpenCode, Pi, Hermes and the headless runs). The window
  and speed for each are in `src/data/harnesses.ts`.
- Codex and Kimi Code play at 2×. Headless runs have long silent waits shortened to 1.2 s. Both are said in the proof
  line.
- Amp, NanoClaw, Cursor and Grok have no recording; they show "No recording of X yet."
- Hermes, Kimi Code and Codex windows were set from the cast timestamps and not checked frame by frame.

## Other sections

- Use cases: four cards, each with one artifact from the repo (agent-grid.json, fleet-12.json, the dusk screenshot,
  a guide).
- Template hand-off: the graph for each template is parsed at build time from the `do:` list of the recorded run
  definitions in `public/runs/usecases/*.json`. The button goes to
  `https://cloud.tangle.tools/workflows/new?template=<id>`.
- Why Tangle: price bars use the live rate card and the rival prices in `rival-facts.ts`, dated 2026-12-15, each linked
  to its source. Vercel is shown at 25% busy CPU. The rates need rechecking on ship day.
- Zero-balance and no-auto-top-up claims were left out because nothing in the repo or docs states them.

## Pricing

- One shared source: `plans.mjs`, `plan-limits.mjs`, `first-topup.mjs`, `home/price.ts` and `data/price-chart.ts`.
- The estimate calculator is `pricing/Estimate.tsx` (brand Select, Slider and SegmentedControl). A month is 30 days;
  the total is the larger of the plan fee and usage.
- "Your bill can’t run away" uses `public/runs/` cap-receipt.json.
- The questions are facts from docs.tangle.tools/sandbox/cost and the served limits.
