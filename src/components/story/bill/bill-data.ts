// Run wall5's bill: nine agents, one machine each, read from the run record. Every figure a reader sees comes
// from here: chargedUsd for the total, each agent's costUsd, split into inferenceUsd (model calls) and
// computeUsd (machine time).
import wall5 from '../../hero-run/wall5-run.json';
import { LOGO } from '../harness';


export const COLOR: Record<string, string> = {
  'claude-code': 'var(--claude-code)',
  codex: 'var(--codex)',
  opencode: 'var(--opencode)',
  pi: 'var(--pi)',
};

export const total = wall5.chargedUsd;
export const cents = Math.round(total * 100);

export const agents = wall5.agents.map((a, i) => ({
  i,
  agent: a.agent,
  harness: a.harness,
  logo: LOGO[a.harness],
  color: COLOR[a.harness],
  usd: a.costUsd,
  model: a.inferenceUsd,
  machine: a.computeUsd,
  // Cents with two places: the nine sum to the total's 25.21.
  c: (a.costUsd * 100).toFixed(2),
  share: a.costUsd / wall5.chargedUsd,
}));

export const byCost = [...agents].sort((a, b) => b.usd - a.usd);
export const modelUsd = agents.reduce((s, a) => s + a.model, 0);
export const machineUsd = agents.reduce((s, a) => s + a.machine, 0);
export const totalCents = (total * 100).toFixed(2);
