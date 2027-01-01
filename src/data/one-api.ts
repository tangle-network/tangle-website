// The coding agents on /guides/claude-code-codex-one-api/ and in /coding-agents.json: every agent in Sandbox's registry whose
// recording ran, with its first reply from /benchmarks/, one for each way a sandbox
// starts. ACP is a bridge to the other agents, so it has no row.
import bench from './benchmarks/sandbox.json';
import { KINDS, startLabel } from './benchmarks/starts.mjs';
import { recordDates } from './benchmarks/timing.mjs';
import { firstReplies } from './facts';
import { loadHarnesses } from './harnesses';

const starts = KINDS.flatMap((kind) => bench.panels.find((p) => p.title === startLabel('First reply, from create', kind))?.rows ?? []);
const first = ['claude-code', 'codex', 'opencode'];
const place = (id: string) => (first.includes(id) ? first.indexOf(id) : first.length);

if (starts.some((r) => r.failed)) throw new Error('one-api: a counted start has no first reply, and the guide says all arrived');
/** Every counted start in that panel, also of the two agents the table leaves out: Grok, and Hermes over ACP. */
export const COUNTED = { starts: starts.reduce((sum, r) => sum + r.n, 0), agents: new Set(starts.map((r) => r.label)).size };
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
