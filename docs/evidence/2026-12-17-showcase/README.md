# Showcase prototype (home steps 1 and 3 of r3's build order), evidence

Branch `redesign/showcase-1216`. Draft; nothing here is approved to merge.

## Checks that ran

- `pnpm verify` on b1966ff707ad (second review's polish: each run opens at its first chapter with content, phone cards
  sized to their text) through `beelink-gate auto`: pass, gate_id `sandbox-fdbd70e64daf90b95cc34ee4296cf2d7`, job
  `job_hgyvtlh4c2ikiqbuq623uht3`, 131 s, $0.0062. Not browser-tested from this box; the 1440, 390 and reduced-motion
  shots come from the Mac recipe.
- Before that, `pnpm verify` on 054eba0c39ef (after the lead's review fixes) through `beelink-gate auto`: pass, gate_id
  `sandbox-c690acadb53ac25aebdffed6f42bcebe`, job `job_2ffknes6ppmedx5ziufdvivt`, 85 s, $0.0042.
- Earlier: `pnpm verify` on 41ed6ece54ab through `beelink-gate auto` (Tangle Sandbox run, eu1): typecheck, examples, runs,
  build, plans, public and llms checks all pass. Receipt: gate_id `sandbox-dcb3833cefbed6baf65876f4dfbdfe8d`, job
  `job_6c3prquutmcevj5vckj4zrnq`, verdict pass, 109 s, $0.0051.

## Not here yet

- The headless videos and stills at 1440, 390 and 1440 with reduced motion, and shoot.py's sideways-scroll and overlap
  checks. The preview recipe (`/Users/drew/code/tangle-website-wt/_preview-recipe/`) is on the Mac and the lane that
  built this runs on a box that cannot reach it and may not build. They are added here when the recipe has run.

## The run record link

No link is shown. `AgentRecord` (sandbox-ui `src/record/AgentRecord.tsx`) is a viewer for records a host passes in; it is
not a served route. Of the 16 Dec run's five sandboxes, all were deleted afterwards (agent-grid.json `deleted`), and
`sandbox.tangle.tools` answers 404 for `/records/<id>`, `/runs/<id>`, `/record`, `/records`, `/r` and `/share`
(read on 16 Dec 2026). `/dashboard/records` answers 200 but is the signed-in dashboard, not a public record.

## Recordings used

- Claude Code (`public/recordings/agent-grid/claude-code-2.cast`, sandbox-us1-241d99da21d6) and Codex (`codex-1.cast`,
  sandbox-us1-184b6fa72cf4): the 16 Dec 2026 run. Claude Code is `-2` because `-1` draws a plugin prompt from 0:20; each
  replay ends where the agent printed its result.
- OpenCode (sandbox-23d49c665a9e, OpenCode 1.19.6) and Pi (sandbox-0fc77bbecd11, Pi 1.5.2): the captures in Sandbox's
  harness catalog (`https://sandbox.tangle.tools/harnesses.json`, 18 Nov 2026, Tangle CLI 0.23.29), byte-identical to
  `https://sandbox.tangle.tools/harness-casts/*.cast` and pinned in `public/recordings/showcase/`. They answer a shorter task
  (read the repository, name the test command) and are not part of the 16 Dec run. They were in the tree at a70ccf7 and
  were dropped later; the 16 Dec OpenCode terminal stayed blank (scripts/recordings/record-agent-grid.md).
- Chapter times were read off the casts. The Tangle CLI version of the 16 Dec run was not recorded (agent-grid.json holds
  the agents' versions only), so Claude Code and Codex show the agent version and no CLI version; OpenCode and Pi show both.
