# Showcase prototype (home steps 1 and 3 of r3's build order), evidence

Branch `redesign/showcase-1216`. Draft; nothing here is approved to merge.

## Checks that ran

- `pnpm verify` on 41ed6ece54ab through `beelink-gate auto` (Tangle Sandbox run, eu1): typecheck, examples, runs,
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

`public/recordings/agent-grid/claude-code-1.cast` and `codex-1.cast` (one production run, 16 Dec 2026, sandboxes
sandbox-us1-525fd4988eb3 and sandbox-us1-184b6fa72cf4). Chapter times were read off the casts. Not used:
- OpenCode has no recording: its 16 Dec terminal stayed blank (scripts/recordings/record-agent-grid.md). Its tab says so.
- "Your own agent" has no recording. Its tab says so.
- The Tangle CLI version of that run was not recorded, so the proof strip shows the agent's version and leaves the CLI out.
