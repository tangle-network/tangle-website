export type RunScore = { task: string; agent: string; round: number; score: number; sandbox?: string; cost_usd?: number };
type Entry = string | { id: string; name?: string; title?: string; label?: string; prompt?: string; model?: string };
export type BenchmarkSheet = { tasks: Entry[]; agents: Entry[]; runs: RunScore[]; measured: string; source: string };

export function nameFor(entries: Entry[], id: string) {
  const entry = entries.find(item => (typeof item === 'string' ? item : item.id) === id);
  return entry && typeof entry !== 'string' ? entry.name || entry.title || entry.label || entry.prompt || id : id;
}

// Consecutive rows printed for seed 7, 4.2 seconds into opencode-toast.cast.
// The terminal elided the later rounds. Stop at that gap.
export const toastScores: [number, number][] = [
  [1, 6.76], [2, 14.92], [3, 21.02], [4, 35.84], [5, 59.11], [6, 80.62], [7, 95.19],
];

export const toast = {
  tasks: [{ id: 'toast', name: 'Perfect the toast' }],
  agents: [{ id: 'opencode', name: 'OpenCode' }],
  runs: toastScores.map(([round, score]) => ({ task: 'toast', agent: 'opencode', round, score })),
};
