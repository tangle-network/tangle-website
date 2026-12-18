// The estimator's sums, apart from the component so a test can run them. The month is 30 days.

export const DAYS = 30;

/** @param {number} n */
export const money = (n) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: n < 100 ? 2 : 0 }).format(n);

/** @typedef {{ name: string, fee: number, atOnce: number | null }} PlanFacts `atOnce` is null for no plan limit. */

/**
 * @param {{ agents: number, hours: number, shape: { shared: number, dedicated: number, rival: number }, cores: 'shared' | 'dedicated', cap: number | null, single: PlanFacts, many: PlanFacts }} input
 *   `cap` is the monthly cap in dollars, or null for none.
 */
export function estimate({ agents, hours, shape, cores, cap, single, many }) {
  const machineHours = agents * hours * DAYS;
  const usage = machineHours * shape[cores];
  const plan = single.atOnce === null || agents <= single.atOnce ? single : many;
  const capped = cap !== null;
  // A paid plan's fee is also its usage credit, so a month costs the larger of the fee and the usage. A cap stops usage
  // at the cap: the worst case is the larger of the fee and the cap, and the expected month never passes it.
  const spent = capped ? Math.min(usage, cap) : usage;
  return {
    plan,
    expected: Math.max(plan.fee, spent),
    worst: capped ? Math.max(plan.fee, cap) : null,
    stopped: capped && usage > cap,
    // What the whole month costs here with no cap. The rival's figure is for all of it, so when a cap stops usage this
    // is the number to set beside it: the capped figure covers only part of the work.
    full: Math.max(plan.fee, usage),
    rival: machineHours * shape.rival,
  };
}

/**
 * The last line, split around the rival's name (the component links the name). When a cap stopped usage the line first says
 * what the whole month costs here, so both prices are for the same running time.
 * @param {{ stopped: boolean, full: number, rival: number }} result
 * @returns {[string, string]}
 */
export function rivalLine(result) {
  return [
    result.stopped ? `Uncapped, this month costs ${money(result.full)} here. ` : '',
    ` CPU and memory cost ${money(result.rival)} for the same hours, before plan fees, add-ons or credits.`,
  ];
}
