// The coding agents on /guides/claude-code-codex-one-api/ and in /coding-agents.json: every agent in Sandbox's registry whose
// recording ran, with its first reply from /benchmarks/, one for each way a sandbox
// starts. ACP is a bridge to the other agents, so it has no row.
import bench from './benchmarks/sandbox.json';
import { KINDS } from './benchmarks/starts.mjs';
import { recordDates } from './benchmarks/timing.mjs';
import { firstReplies } from './facts';
import { loadHarnesses } from './harnesses';

const first = ['claude-code', 'codex', 'opencode'];
const place = (id: string) => (first.includes(id) ? first.indexOf(id) : first.length);

export const START_DATES = recordDates(bench.window);
export const START_MODEL = bench.reply_models.join(' and ');

export async function oneApiAgents() {
  const agents = (await loadHarnesses()).flatMap(({ id, name, logo }) => {
    const rows = id === 'acp' ? [] : firstReplies(name);
    const [ready, warm, cold] = KINDS.map((start) => rows.find((r) => r.start === start));
    return rows.length ? [{ id, name, logo, ready, warm, cold, starts: rows.reduce((sum, r) => sum + r.n, 0) }] : [];
  }).sort((a, b) => place(a.id) - place(b.id));
  for (const id of first) {
    if (!agents.some((agent) => agent.id === id)) throw new Error(`one-api: no test starts for ${id}`);
  }
  return agents;
}
