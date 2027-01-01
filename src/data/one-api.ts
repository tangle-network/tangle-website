// The coding agents on /guides/claude-code-codex-one-api/ and in /agent-start-times.json: every agent in Sandbox's registry
// whose recording ran, with its measured start from /benchmarks/. ACP is a bridge to the other agents, so it has no row.
import { formatSpanDuration } from '@tangle-network/charts';
import bench from './benchmarks/sandbox.json';
import { recordDates } from './benchmarks/timing.mjs';
import { loadHarnesses } from './harnesses';

const starts = bench.panels.find((p) => p.title === 'First reply, from create')!.rows;

export const START_DATES = recordDates(bench.window);
export const START_MODEL = bench.reply_models.join(' and ');

export async function oneApiAgents() {
  const agents = (await loadHarnesses()).flatMap(({ id, name, logo }) => {
    const row = id === 'acp' ? undefined : starts.find((r) => r.label === name);
    return row ? [{ id, name, logo, runs: row.n, medianMs: row.p50, slowestMs: row.max, regions: row.cells, median: formatSpanDuration(row.p50) }] : [];
  }).sort((a, b) => a.medianMs - b.medianMs);
  for (const id of ['claude-code', 'codex', 'opencode']) {
    if (!agents.some((agent) => agent.id === id)) throw new Error(`one-api: no measured start for ${id}`);
  }
  return agents;
}
