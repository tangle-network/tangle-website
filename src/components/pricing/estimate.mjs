import { PLANS, sandboxesAtOnce } from '../../data/plans.mjs';

export const DAYS = 30;
const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
/** @param {number} n */
export const money = (n) => dollars.format(n);

const plans = PLANS.map((plan) => ({
  name: plan.name,
  fee: plan.monthlyPriceCents / 100,
  credit: plan.creditsPerMonth / 100,
  atOnce: sandboxesAtOnce(plan.features[0]),
})).sort((a, b) => a.fee - b.fee);

/**
 * One sandbox per agent. Choose the lowest fee that covers the concurrency.
 * Apply the included credit once, before rounding the whole month's charge.
 * @param {{ agents: number, hours: number, hourly: number }} input
 */
export function estimate({ agents, hours, hourly }) {
  const plan = plans.find((p) => p.atOnce === null || agents <= p.atOnce);
  if (!plan) throw new Error('No plan covers this many agents');
  const machineHours = agents * hours * DAYS;
  const usage = machineHours * hourly;
  const credit = Math.min(plan.credit, usage);
  return { plan, machineHours, usage, credit, month: usage + (plan.fee - credit) };
}
