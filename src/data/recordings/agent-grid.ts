import run from './agent-grid.json';
import type { GridTile } from '../../components/home/AgentGrid';

// The hero's terminal wall, from one recorded production run: several harnesses given the same task at the same time,
// each in its own sandbox. agent-grid.json is that run's manifest (scripts/recordings/record-agent-grid.md says how it
// was recorded); the casts it names sit in public/recordings/agent-grid/.

const logos: Record<string, string> = {
  'claude-code': '/images/harness/claude-code.svg',
  codex: '/images/harness/codex.png',
  opencode: '/images/harness/opencode.svg',
  'kimi-code': '/images/harness/kimi-code.png',
  pi: '/images/harness/pi.svg',
  hermes: '/images/harness/hermes.png',
  openclaw: '/images/harness/openclaw.png',
  prime: '/images/harness/prime-agent.png',
};

type Entry = (typeof run.harnesses)[number];
const tile = (h: Entry): GridTile => {
  if (!logos[h.id]) throw new Error(`agent-grid: no logo for harness ${h.id}`);
  const startMs = h.castStartOffsetMs;
  return {
    id: h.id, name: h.name, logo: logos[h.id], version: h.version, model: h.model ?? null, sandboxId: h.sandboxId,
    cast: `/recordings/agent-grid/${h.cast}`, startMs, endMs: startMs + h.durationMs,
    status: h.status as GridTile['status'],
    tests: h.outcome && Number.isFinite(h.outcome.tests) ? { pass: h.outcome.pass, total: h.outcome.tests } : null,
    usd: (h.computeUsd ?? 0) + (h.modelUsd ?? 0),
  };
};

export const tiles = run.harnesses.map(tile);
export const totalMs = Math.max(...tiles.map(t => t.endMs));
export const grid = {
  recordedAt: run.recordedAt,
  task: run.task,
  totalUsd: run.totalUsd,
  deleted: run.deleted.length === tiles.length && run.deleted.every(d => d.status !== 'present'),
};
if (!tiles.length || tiles.some(t => t.endMs <= t.startMs)) throw new Error('agent-grid.json is not a usable recording.');
