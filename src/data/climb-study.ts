import benchmark from './harness-benchmark.json';
import type { Harness } from './harnesses';

// The three paced waves ran every turn. Include replacements for refused
// placements. The pilot and the original throttled traffic wave are separate.
// https://github.com/tangle-network/tangle-website/blob/1ec9bb9b8be21d1eb5800b07a42c5ebc048c0d58/src/data/harness-benchmark/climb/README.md
const studyData = benchmark.climb;
const paced = studyData.cohorts.paced;
const tasks = [
  { id: 'traffic', name: 'Server traffic', wave: 'paced-traffic', unit: 'requests/s',
    score: 'Route as many requests per second as possible before any of six servers overloads.' },
  { id: 'audio', name: 'Sound mix', wave: 'audio', unit: '% of perfect sync',
    score: 'Align six audio channels. Score their combined energy as a percentage of perfect sync.' },
  { id: 'bakery', name: 'Bakery', wave: 'bakery', unit: 'USD per day',
    score: 'Set daily bake quantities to maximize average profit per day over a hidden year.' },
] as const;

// Ship just the scores and the per-sandbox ledger totals, never 1 MB of
// records in the hydration payload. Null grades stay null throughout.
export function study(harnesses: Harness[]) {
  const agents = studyData.agents.map(({ id, name, harness, billing, model }) => {
    const logo = harness === 'grok' ? '/images/harness/grok.svg' : harnesses.find(h => h.id === harness)?.logo;
    if (!logo) throw new Error('Missing logo for ' + name);
    return { id, name, logo, model, billing };
  });
  const rounds = paced.overall.scored_by_round.length;
  const results = tasks.map(task => {
    const workers = studyData.trajectories.filter(t => t.wave === task.wave || t.wave === 'fill-' + task.wave)
      .map(t => ({ agent: t.agent, scores: t.scores, cost: t.compute_usd }));
    const expected = paced.by_task[task.id];
    if (workers.length !== expected.assigned || workers.some(w => w.scores.length !== rounds)
        || workers.filter(w => w.scores[0] != null && w.scores.slice(1).some(v => v != null)).length !== expected.comparable
        || workers.filter(w => w.scores.every(v => v != null)).length !== expected.all_six) {
      throw new Error('Check the paced cohort for ' + task.id);
    }
    return { ...task, workers, peak: expected.concurrency.peak };
  });
  return { agents, rounds, tasks: results, count: paced.agents, cost: paced.compute_usd };
}

export type Study = ReturnType<typeof study>;
export type Trial = Study['tasks'][number]['workers'][number];
