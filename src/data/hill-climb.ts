type Named = string | { id: string; label?: string; name?: string; title?: string };
export type Measurements = {
  tasks: Named[];
  agents: Named[];
  runs: { task: string; agent: string; round: number; score: number }[];
  measured?: string;
  source?: string;
};

// opencode-toast.cast, 4.2 s. Only the consecutive rounds printed for seed 7.
export const toast: [number, number][] = [[1, 6.76], [2, 14.92], [3, 21.02], [4, 35.84], [5, 59.11], [6, 80.62], [7, 95.19]];
const recording: Measurements = {
  tasks: [{ id: 'toast', label: 'Make the perfect toast' }],
  agents: [{ id: 'opencode', name: 'OpenCode' }],
  runs: toast.map(([round, score]) => ({ task: 'toast', agent: 'opencode', round, score })),
};

const files = import.meta.glob<Measurements>('./harness-benchmark*.json', { eager: true, import: 'default' });
const data = files['./harness-benchmark.json'];
export const benchmark = data?.runs.length ? data : recording;
