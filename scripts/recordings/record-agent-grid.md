# The home page's agent wall: how it was recorded

The wall under the home page's heading replays one run on production Tangle. Several coding agents got the same
prompt at the same moment, each in its own sandbox, and each terminal was recorded as it happened.

## The run on 16 Dec 2026

- Task: `tangle-network/sandbox-demo` at `ralph-cron` (bbe65d6). The prompt, the same for every agent:
  "Implement src/cron.js to the spec in SPEC.md. Run npm test as you go and stop when all tests pass."
- Six agents started between 20:01:45.8Z and 20:01:47.3Z in six us1 sandboxes:
  - two Claude Code 2.1.332 on a Claude plan;
  - two codex-cli 0.169.0 on a ChatGPT plan;
  - one Kimi Code 2.6.3 on a Kimi Code plan;
  - one OpenCode 1.19.6 on the GLM Coding Plan.
- Five finished, and `npm test` then passed 41 of 41 in each. Those five are on the page.
- OpenCode's terminal stayed blank. It hung installing its provider package from the sandbox's npm cache, and a solo
  retry hung the same way. Its sandbox still scored 2 of 41, which the untouched repository already passes. It is left
  off the page.
- Every sandbox was deleted afterwards.
- Sandbox compute for the five came to $0.033. The models ran on the plans, so there was no per-token charge.

| Tile | Sandbox | Model shown in the terminal | Agent's last output (s) |
|---|---|---|---|
| claude-code-1 | sandbox-us1-525fd4988eb3 | Sonnet 5.5 | 25.1 (see below) |
| claude-code-2 | sandbox-us1-241d99da21d6 | Sonnet 5.5 | 24.9 |
| codex-1 | sandbox-us1-184b6fa72cf4 | GPT-6.3-Astra | 46.0 |
| codex-2 | sandbox-us1-7c3e2be6a61e | GPT-6.3-Astra | 44.0 |
| kimi-code | sandbox-us1-548f25d56544 | kimi-for-coding | 74.5 |

## Recording

For each agent:

1. Create the sandbox with the repository:
   `tangle sandbox create --backend <harness> --git-url https://github.com/tangle-network/sandbox-demo --git-ref ralph-cron`.
   The plan's login is stored as a sandbox secret.
2. Record `tangle agent prompt <sandbox> "<prompt>" --interactive --harness <harness>` with asciinema in a 120x32 tmux
   pane.
3. Detach (Ctrl-]) once the harness has been idle for 90 s.
4. Run `npm test` through `tangle exec` to score the result.
5. Delete the sandbox.

The only key sent to any terminal besides the detach was one Escape. It went to claude-code-1 at 49.95 s to close
Claude Code's "Install this LSP plugin?" dialog. Claude Code had drawn the dialog below the agent's work about 20 s in,
and the agent finished at 25.1 s with the dialog still open. The page cuts that tile at the agent's finish, so neither
the Escape nor the redraw it caused is shown. The dialog shows in the tile from about 0:20, as recorded.

## Onto the page

`python3 -I scripts/recordings/compact_agent_grid.py <run dir> .` writes `src/data/recordings/agent-grid.json` and
`public/recordings/agent-grid/*.cast`.

It cuts each cast 3 s after the agent's last output. The rest of the cast is the 90 s idle wait before the detach.
Everything before the cut is played as recorded.

Each tile starts at its own offset on one clock, so the replay keeps the agents in step with each other.
