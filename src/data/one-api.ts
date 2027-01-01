// The coding agents on /guides/claude-code-codex-one-api/ and in /coding-agents.json: every agent in Sandbox's registry whose
// recording ran, with its counted test starts from /benchmarks/. ACP is a bridge to the other agents, so it has no row.
// No start time here: these runs do not tell a sandbox that was ready from one that began from nothing, and a median over both
// says nothing about either.
import bench from './benchmarks/sandbox.json';
import { recordDates } from './benchmarks/timing.mjs';
import { loadHarnesses } from './harnesses';

const starts = bench.panels.find((p) => p.title === 'First reply, from create')!.rows;
const first = ['claude-code', 'codex', 'opencode'];
const place = (id: string) => (first.includes(id) ? first.indexOf(id) : first.length);

if (starts.some((r) => r.failed)) throw new Error('one-api: a counted start has no first reply, and the guide says all arrived');
/** Every counted start in that panel, also of the two agents the table leaves out: Grok, and Hermes over ACP. */
export const COUNTED = { starts: starts.reduce((sum, r) => sum + r.n, 0), agents: starts.length };
export const START_DATES = recordDates(bench.window);
export const START_MODEL = bench.reply_models.join(' and ');

export async function oneApiAgents() {
  const agents = (await loadHarnesses()).flatMap(({ id, name, logo }) => {
    const row = id === 'acp' ? undefined : starts.find((r) => r.label === name);
    if (!row) return [];
    return [{ id, name, logo, starts: row.n }];
  }).sort((a, b) => place(a.id) - place(b.id));
  for (const id of first) {
    if (!agents.some((agent) => agent.id === id)) throw new Error(`one-api: no test starts for ${id}`);
  }
  return agents;
}
