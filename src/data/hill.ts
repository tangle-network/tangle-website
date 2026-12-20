import benchmark from './harness-benchmark.json';
import summary from './harness-benchmark/summary.json';

// Each row is a turn, not a worker. Keep the projection out of the browser
// bundle and send only the prompt, agent and four scores for each sandbox.
export function hillData(logos: Record<string, string>) {
  const {tasks, agents, runs, fleet} = benchmark;
  const rounds = Math.max(...runs.map(row => row.round));
  const workers = new Map<string, {sandbox: string; agent: string; task: string; scores: (number | null)[]}>();
  for (const {sandbox, agent, task, score, round} of runs) {
    const worker = workers.get(sandbox) ?? {sandbox, agent, task, scores: Array(rounds).fill(null)};
    worker.scores[round - 1] = score;
    workers.set(sandbox, worker);
  }
  // Only four tasks have a proven minimum. An observed best score on
  // the fifth task is not a bound.
  const minima: Record<string, number | undefined> = summary.proven_minima;
  if (summary.executions !== runs.length || summary.with_sandbox !== workers.size || summary.end !== benchmark.measured) {
    throw new Error('The benchmark and its verified bounds must come from the same campaign.');
  }
  return {
    tasks: tasks.map(task => ({...task, minimum: minima[task.id]})),
    agents: agents.map(({id, name, model}) => ({id, name, model, logo: logos[id] ?? '/images/harness/' + id + '.svg'})),
    rounds,
    workers: Array.from(workers.values()),
    peak: fleet.concurrent_peak,
    optimalStarts: summary.overall.paired_optimal_first,
    compute: fleet.compute_usd,
  };
}

export type HillData = ReturnType<typeof hillData>;
