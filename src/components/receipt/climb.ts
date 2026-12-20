import data from '../../data/harness-benchmark.json';
import type { Harness } from '../../data/harnesses';

export interface Worker {
  sandbox: string;
  agent: string;
  scores: (number | null)[];
}

// The unit of comparison is one sandbox, never two attempts that happened to
// use the same agent. Lower scores win for all five recorded objectives.
export function change({ scores }: Worker) {
  const first = scores[0];
  const last = scores[scores.length - 1];
  if (first == null || last == null) return 'missing';
  return last < first ? 'improved' : last > first ? 'worse' : 'tied';
}

export function outcomes(workers: Worker[]) {
  const counts = { missing: 0, improved: 0, worse: 0, tied: 0 };
  for (const worker of workers) counts[change(worker)]++;
  return counts;
}

const titles: Record<string, [string, string]> = {
  pack: ['Rolls', 'Rolls used'],
  schedule: ['Jobs', 'Longest worker load'],
  tour: ['Trip', 'Blocks traveled'],
  wire: ['Wiring', 'Weighted wire length'],
  depots: ['Depots', 'Total distance in blocks'],
};

// Send only the scores and identifiers to the picker. The full record, including
// prompts, timing and billing fields, is separately available for download.
export function climb(harnesses: Harness[]) {
  const rounds = Math.max(...data.runs.map(row => row.round));
  const tasks = data.tasks.map(({ id, prompt, title }) => {
    const runs = new Map<string, Worker>();
    for (const { sandbox, agent, round, score } of data.runs.filter(row => row.task === id)) {
      if (!runs.has(sandbox)) runs.set(sandbox, { sandbox, agent, scores: Array(rounds).fill(null) });
      const run = runs.get(sandbox)!;
      if (run.agent !== agent) throw new Error('Multiple agents in ' + sandbox);
      run.scores[round - 1] = score;
    }
    const [label, unit] = titles[id] ?? [title, 'Score'];
    // Open on a run that changed. Keep the rest, including every missing score.
    const order = { improved: 0, worse: 1, tied: 2, missing: 3 };
    const workers = Array.from(runs.values()).sort((a, b) => order[change(a)] - order[change(b)]);
    return { id, label, title, prompt, unit, workers };
  });
  const agents = data.agents.map(({ id, name, model, harness }) => {
    // Grok participated in the benchmark but isn't in the launch gallery.
    // Its mark is from @lobehub/icons-static-svg in the Sandbox UI lockfile.
    const logo = harness === 'grok' ? '/images/harness/grok.svg' : harnesses.find(h => h.id === harness)?.logo;
    if (!logo) throw new Error('Missing benchmark logo for ' + name);
    return { id, name, model, logo };
  });
  return { tasks, agents, rounds };
}

export type Campaign = ReturnType<typeof climb>;
