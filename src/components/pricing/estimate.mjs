import { PLANS, sandboxesAtOnce } from '../../data/plans.mjs';
import { hourlyBreakdown, STANDARD_MACHINE } from '../../data/sandbox-hour.mjs';

export const DAYS = 30;
const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
/** @param {number} n */
export const money = (n) => dollars.format(n);

// https://id.tangle.tools/v1/plans owns plan fees, included credit and concurrency.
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
  const dailyHours = agents * hours;
  const machineHours = dailyHours * DAYS;
  const usage = machineHours * hourly;
  const credit = Math.min(plan.credit, usage);
  const month = usage + (plan.fee - credit);
  return { plan, agents, hours, dailyHours, machineHours, hourly, usage, credit, day: month / DAYS, month };
}

/**
 * Split the rounded compute subtotal by largest remainder. At 200 machines,
 * rounding each daily line independently would add an extra cent to the receipt.
 * @param {number[]} rates
 * @param {number} hours
 * @param {number} total
 */
function amounts(rates, hours, total) {
  const exact = rates.map((rate) => rate * hours * 100);
  const cents = exact.map(Math.floor);
  const left = Math.round(total * 100) - cents.reduce((a, b) => a + b, 0);
  const order = exact.map((value, i) => ({ i, remainder: value - cents[i] }))
    .sort((a, b) => b.remainder - a.remainder);
  for (const { i } of order.slice(0, left)) cents[i]++;
  return cents.map((value) => value / 100);
}

/**
 * @param {Parameters<typeof hourlyBreakdown>[0]} rates
 * @param {{cpu:number, memory:number}} machine
 * @param {boolean} dedicated
 * @param {number} agents
 * @param {number} hours
 */
export function receipt(rates, machine, dedicated, agents, hours) {
  const { cpu, memory } = machine;
  const { diskGB } = STANDARD_MACHINE;
  const costs = hourlyBreakdown(rates, cpu, memory, diskGB, dedicated);
  const bill = estimate({ agents, hours, hourly: costs.hourly });
  const items = [
    { name: `${cpu} ${dedicated ? 'dedicated' : 'shared'} vCPU`, rate: costs.processor },
    { name: `${memory} GiB RAM`, rate: costs.memory },
    { name: `${diskGB} GiB disk`, rate: costs.disk },
  ];
  if (costs.minimum > 0) items.push({ name: 'Hourly minimum adjustment', rate: costs.minimum });
  const prices = items.map((item) => item.rate);
  const day = amounts(prices, bill.dailyHours, bill.dailyHours * bill.hourly);
  const month = amounts(prices, bill.machineHours, bill.usage);
  const lines = items.map(({ name }, i) => ({ name, day: day[i], month: month[i] }));
  return { ...bill, lines };
}
