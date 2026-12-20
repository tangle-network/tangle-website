import benchmark from './harness-benchmark.json';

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
  return {
    tasks,
    agents: agents.map(({id, name, model}) => ({id, name, model, logo: logos[id] ?? '/images/harness/' + id + '.svg'})),
    rounds,
    workers: Array.from(workers.values()),
    peak: fleet.concurrent_peak,
    compute: fleet.compute_usd,
  };
}

export type HillData = ReturnType<typeof hillData>;
