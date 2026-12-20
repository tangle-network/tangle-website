import measurements from './harness-benchmark.json';

export type Entry = string | { id: string; name?: string; title?: string; label?: string; harness?: string };
export type Run = { task: string; agent: string; round: number; score: number; cost_usd?: number; sandbox?: string };
export type Measurements = { tasks: Entry[]; agents: Entry[]; runs: Run[] };

// opencode-toast.cast, 4.2 s. Only the consecutive rows for seed 7 were shown.
export const toast: [number, number][] = [[1, 6.76], [2, 14.92], [3, 21.02], [4, 35.84], [5, 59.11], [6, 80.62], [7, 95.19]];
export const toastTask: Measurements = {
  tasks: [{ id: 'toast', title: 'Make the perfect toast' }],
  agents: [{ id: 'opencode', name: 'OpenCode' }],
  runs: toast.map(([round, score]) => ({ task: 'toast', agent: 'opencode', round, score })),
};

export const benchmark: Measurements = measurements.runs.length ? measurements : toastTask;
