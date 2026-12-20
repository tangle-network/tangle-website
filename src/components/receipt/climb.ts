import benchmark from '../../data/harness-benchmark.json';
import type { Harness } from '../../data/harnesses';

const study = benchmark.climb;

// Send the chart the measurements, not the full receipts. Each task keeps
// the same scale when the visitor switches between agents.
export function climb(harnesses: Harness[]) {
  const rounds = study.overall.scored_by_round.length;
  const agents = study.agents.map(({ id, name, model, harness, billing }) => {
    const logo = harness === 'grok' ? '/images/harness/grok.svg' : harnesses.find(h => h.id === harness)?.logo;
    if (!logo) throw new Error('Missing benchmark logo for ' + name);
    return { id, name, model, logo, free: billing.endsWith(':free') };
  });

  const tasks = study.tasks.map(({ id, title, unit, calibration }) => {
    const workers = study.trajectories.filter(row => row.task === id)
      .map(({ sandbox, agent, scores }) => ({ sandbox, agent, scores }));
    const label = id.charAt(0).toUpperCase() + id.slice(1);
    return { id, label, title, unit, maximum: calibration.maximum, workers };
  });
  if (tasks.flatMap(t => t.workers).length !== study.fleet.agents ||
      study.runs.length !== rounds * study.fleet.agents) {
    throw new Error('Incomplete benchmark trajectories');
  }
  return { tasks, agents, rounds };
}

export type Campaign = ReturnType<typeof climb>;
export type Task = Campaign['tasks'][number];
export type Worker = Task['workers'][number];
export type Agent = Campaign['agents'][number];

export function repeatedHighs(route: typeof study.cohorts.paced.by_route.plan) {
  // Histogram index = number of strict new highs after the first score.
  const count = route.complete_new_best_counts.slice(2).reduce((sum, n) => sum + n, 0);
  return count + ' of ' + route.all_six;
}
