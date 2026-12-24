// One real task given to three coding agents at once on 16 Dec 2026, each in its own Tangle sandbox on production.
// src/data/recordings/agent-grid.json is the run's record; it ran a second Claude Code and Codex as well, which are not
// drawn. Times are each sandbox's start on the run's clock (castStartOffsetMs) and the moment its own output first reported
// 41 of 41. The recordings in /recordings/benchmark/ were rewritten to hold only the screen cells that change (brand
// packages/ui/fixtures/story-run/README.md), so every frame matches the raw recording.
import type { AgentRef, AgentRun, RunTask } from '@tangle-network/ui/story';
import grid from './recordings/agent-grid.json';

const logo = (file: string) => `/images/harness/${file}`;
const claude: AgentRef = { id: 'claude-code', name: 'Claude Code', logo: logo('claude-code.svg'), version: '2.1.332', model: { name: 'Sonnet 5.5' } };
const codex: AgentRef = { id: 'codex', name: 'Codex', logo: logo('codex.png'), version: 'codex-cli 0.169.0', model: { name: 'GPT-6.3-Astra' } };
const kimi: AgentRef = { id: 'kimi-code', name: 'Kimi Code', logo: logo('kimi-code.png'), version: '2.6.3', model: { name: 'kimi-for-coding' } };

const ran = (id: string) => {
  const h = grid.harnesses.find((x) => x.id === id);
  if (!h) throw new Error(`${id} is not in agent-grid.json`);
  return h;
};
// One run of the spec task: its own sandbox, start, length and machine cost, from the run's record.
const spec = (id: string, agent: AgentRef, passAtMs: number, cast: string): AgentRun => {
  const h = ran(id);
  return {
    id, agent, sandboxId: h.sandboxId, startMs: h.castStartOffsetMs, endMs: h.castStartOffsetMs + h.durationMs, outcome: 'passed',
    costUsd: h.computeUsd + h.modelUsd, checks: { total: h.outcome.tests, done: 2, steps: [{ atMs: h.castStartOffsetMs + passAtMs, done: h.outcome.pass }] },
    terminal: { kind: 'cast', src: `/recordings/benchmark/${cast}` },
  };
};

export const specRun: { task: RunTask; runs: AgentRun[] } = {
  task: { text: grid.task.prompt, repo: { url: grid.task.repo, ref: grid.task.ref }, checks: { done: 2, total: 41 } },
  runs: [
    spec('claude-code-2', claude, 24_040, 'claude-code-2.cast'),
    spec('codex-1', codex, 45_640, 'codex-1.cast'),
    spec('kimi-code', kimi, 60_100, 'kimi-code.cast'),
  ],
};

/** The end of the last run, for its clock. */
export const specEnd = Math.max(...specRun.runs.map((r) => r.endMs ?? 0));
