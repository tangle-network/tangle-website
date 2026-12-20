import benchmark from './harness-benchmark.json';
import { harnessLogo } from './harnesses';

// Keep the full metering record server-side. Two runs with the same agent and
// task still have different files, so a line must stay inside one sandbox.
type Trial = { sandbox: string; scores: (number | null)[] };
const labels: Record<string, [string, string]> = {
  schedule: ['Jobs', 'Longest worker load'],
  pack: ['Rolls', 'Rolls used'],
  tour: ['Tour', 'Round trip in blocks'],
  wire: ['Wire', 'Weighted wire length'],
  depots: ['Depots', 'Total distance in blocks'],
};

export function hillClimb() {
  const { runs, agents, fleet } = benchmark;
  const rounds = Math.max(...runs.map(row => row.round));
  const workers = new Set<string>();
  const tasks = benchmark.tasks.map(({ id, title, prompt }) => {
    const [label, unit] = labels[id];
    const outcomes = { improved: 0, tied: 0, worse: 0, unpaired: 0 };
    const entries = agents.map(agent => {
      const sandboxes = new Map<string, Trial>();
      const rows = runs.filter(r => r.task === id && r.agent === agent.id);
      for (const { sandbox, score, round } of rows) {
        if (!sandboxes.has(sandbox)) {
          if (workers.has(sandbox)) throw new Error('Mismatched task or agent for ' + sandbox);
          workers.add(sandbox);
          sandboxes.set(sandbox, { sandbox, scores: new Array(rounds) });
        }
        const { scores } = sandboxes.get(sandbox)!;
        if (round < 1 || round - 1 in scores) throw new Error('Unexpected round in ' + sandbox);
        scores[round - 1] = score;
      }
      const trials = [...sandboxes.values()];
      for (const { scores } of trials) {
        if (scores.findIndex(score => score === undefined) !== -1) throw new Error('Missing benchmark round for ' + agent.id);
        const first = scores[0], last = scores[rounds - 1];
        if (first === null || last === null) outcomes.unpaired++;
        else if (last < first) outcomes.improved++;
        else if (last > first) outcomes.worse++;
        else outcomes.tied++;
      }
      return { id: agent.id, name: agent.name, logo: harnessLogo(agent.harness), model: agent.model,
        scored: rows.filter(row => row.score !== null).length, attempts: rows.length, trials };
    }).filter(entry => entry.trials.length);
    return { id, label, title, unit, prompt, outcomes, entries };
  });
  if (workers.size !== fleet.agents) throw new Error('Sandbox count and fleet size disagree');
  return {
    tasks, rounds, fleet, agents: agents.length, attempts: runs.length,
    scored: runs.filter(row => row.score !== null).length,
  };
}

export type HillClimb = ReturnType<typeof hillClimb>;
