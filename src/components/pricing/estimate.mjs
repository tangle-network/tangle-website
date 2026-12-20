// The estimator's sums, apart from the component so a test can run them. The month is 30 days.

export const DAYS = 30;

/** @param {number} n */
export const money = (n) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: n < 100 ? 2 : 0 }).format(n);

/** @typedef {{ name: string, fee: number, atOnce: number | null }} PlanFacts `atOnce` is null for no plan limit. */

/**
 * The whole month: every agent's machine for every hour asked, at the machine's hourly rate, on the cheapest plan that runs
 * that many at once. A paid plan's fee comes back as usage, so its month is the larger of the fee and the usage.
 * @param {{ agents: number, hours: number, shape: { shared: number, dedicated: number, rival: number }, cores: 'shared' | 'dedicated', single: PlanFacts, many: PlanFacts }} input
 */
export function estimate({ agents, hours, shape, cores, single, many }) {
  const machineHours = agents * hours * DAYS;
  const usage = machineHours * shape[cores];
  const plan = single.atOnce === null || agents <= single.atOnce ? single : many;
  return {
    plan,
    machineHours,
    usage,
    month: Math.max(plan.fee, usage),
    // The rival's CPU and memory for the same machine hours, at its per-second rates for the same machine.
    rival: machineHours * shape.rival,
  };
}
