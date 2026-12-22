import benchmark from './harness-benchmark.json';

// Every sandbox that worked on the traffic problem in the 20 Dec 2026 run, for the homepage's wall of lamps. A lamp shows
// the best score its sandbox had reached by each round, so the wall only ever gets brighter. No agent is named: the agents ran different models, so a
// score here compares answers, not agents. Scores, sandbox ids and compute are the run's own records (src/data/harness-benchmark/climb/README.md).
const task = benchmark.climb.tasks.find((t) => t.id === 'traffic')!;
const runs = benchmark.climb.trajectories.filter((t) => t.task === task.id);

export type Lamp = { sandbox: string; best: number[] };
export const ROUNDS = 6;

// The run started its sandboxes in batches. A fixed shuffle spreads them, so the wall lights all over at once.
const order = (id: string) => [...id].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

export const lamps: Lamp[] = runs.toSorted((a, b) => order(a.sandbox) - order(b.sandbox)).map((run) => {
  let best = 0;
  return {
    sandbox: run.sandbox,
    best: Array.from({ length: ROUNDS }, (_, i) => (best = Math.round(Math.max(best, run.scores[i] ?? 0)))),
  };
});
export const top = Array.from({ length: ROUNDS }, (_, i) => Math.max(...lamps.map((l) => l.best[i])));
export const compute = runs.reduce((sum, run) => sum + run.compute_usd, 0);
export const unit = 'requests per second';
if (!lamps.length || !(top[ROUNDS - 1] > top[0]) || !(compute > 0)) throw new Error('fleet-wall: the traffic run is not usable.');
