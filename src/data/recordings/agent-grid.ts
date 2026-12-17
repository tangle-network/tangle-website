import run from './agent-grid.json';
import type { GridTile } from '../../components/home/AgentGrid';

// The hero's terminal wall, from one recorded production run: several coding agents given the same task at the same
// time, each in its own sandbox. agent-grid.json and the casts in public/recordings/agent-grid/ come from
// scripts/recordings/compact_agent_grid.py; scripts/recordings/record-agent-grid.md says how the run was recorded.

const logos: Record<string, string> = {
  'claude-code': '/images/harness/claude-code.svg',
  codex: '/images/harness/codex.png',
  opencode: '/images/harness/opencode.svg',
  'kimi-code': '/images/harness/kimi-code.png',
  pi: '/images/harness/pi.svg',
  hermes: '/images/harness/hermes.png',
};

type Entry = (typeof run.harnesses)[number];
const tile = (h: Entry): GridTile => {
  if (!logos[h.harness]) throw new Error(`agent-grid: no logo for harness ${h.harness}`);
  const startMs = h.castStartOffsetMs;
  return {
    id: h.id, name: h.name, logo: logos[h.harness], version: h.version, model: h.model, credential: h.credential,
    sandboxId: h.sandboxId, cast: `/recordings/agent-grid/${h.cast}`, startMs, endMs: startMs + h.durationMs,
    status: h.status as GridTile['status'], tests: { pass: h.outcome.pass, total: h.outcome.tests },
    usd: h.computeUsd + h.modelUsd,
  };
};

/** What a tile says about its tests: "All tests pass" when every one did, otherwise the plain fraction. */
export const testsLine = (tests: { pass: number; total: number } | null, status?: string) =>
  !tests ? (status ?? '') : tests.pass === tests.total ? 'All tests pass' : `${tests.pass} of ${tests.total} tests pass`;

export const tiles = run.harnesses.map(tile);
export const totalMs = Math.max(...tiles.map(t => t.endMs));
const plans = [...new Set(run.harnesses.map(h => h.credential))];
export const grid = {
  recordedAt: run.recordedAt,
  task: run.task,
  totalUsd: run.totalUsd,
  allPassed: tiles.every(t => t.tests && t.tests.pass === t.tests.total),
  tests: tiles[0].tests?.total,
  /** "Claude, ChatGPT and Kimi Code plans" */
  plans: plans.map(p => p.replace(/ plan$/, '')).join(', ').replace(/, ([^,]*)$/, ' and $1') + ' plans',
  modelUsd: run.harnesses.reduce((sum, h) => sum + h.modelUsd, 0),
  deleted: run.deleted.length === tiles.length && run.deleted.every(d => d.status === 'deleted'),
};
if (!tiles.length || tiles.some(t => t.endMs <= t.startMs)) throw new Error('agent-grid.json is not a usable recording.');
