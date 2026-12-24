import { PLANS, runningDiskGiB, sandboxesAtOnce } from '../../data/plans.mjs';
import { hourlyBreakdown } from '../../data/sandbox-hour.mjs';
import { priceLines } from '../../data/price-lines.mjs';
import { workload, range, HOURS_PER_DAY, volumeLimit } from '../../data/sandbox-sizes.mjs';

export const DAYS = workload.days;
const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
/** @param {number} n */
export const money = (n) => dollars.format(n);
export const number = new Intl.NumberFormat('en-US').format;

// https://id.tangle.tools/v1/plans owns plan fees, included credit and concurrency.
const plans = PLANS.map((plan) => ({
  name: plan.name,
  fee: plan.monthlyPriceCents / 100,
  credit: plan.creditsPerMonth / 100,
  atOnce: sandboxesAtOnce(plan.features[0]),
  runningDisk: runningDiskGiB(plan.features[0]),
})).sort((a, b) => a.fee - b.fee);

/**
 * Apply one month's included credit once, up to the cost of actual usage.
 * The plan must allow this many sandboxes at once and their disk in total.
 * @param {{sandboxes:number, hours:number, hourly:number, storage?:number, diskGB?:number}} input
 */
export function estimate({ sandboxes, hours, hourly, storage = 0, diskGB = 0 }) {
  const plan = plans.find((p) => (p.atOnce === null || sandboxes <= p.atOnce)
    && (p.runningDisk === null || sandboxes * diskGB <= p.runningDisk));
  if (!plan) throw new Error('No plan covers this many sandboxes');
  const dailyHours = sandboxes * hours;
  const machineHours = dailyHours * DAYS;
  const usage = machineHours * hourly + storage;
  const credit = Math.min(plan.credit, usage);
  const month = usage + (plan.fee - credit);
  return { plan, sandboxes, hours, dailyHours, machineHours, hourly, usage, credit, day: month / DAYS, month };
}

/**
 * @typedef {{cpu:number, memory:number, diskGB:number, volumeGB:number}} Machine
 * @typedef {Parameters<typeof hourlyBreakdown>[0] & {volumeStorage:{usdPerGbMonth:number, hoursPerMonth:number, bytesPerGb:number}}} Meter
 */

/**
 * Each sandbox pays for disk while running. Only detached volumes have a
 * separate storage charge. Estimate the average detached GB for the account
 * over the period. A stopped sandbox can still hold a volume.
 * https://docs.tangle.tools/sandbox/volumes
 * https://github.com/tangle-network/agent-container/blob/develop/products/sandbox/api/src/cf/volume-storage-billing.ts
 * @param {Meter} rates
 * @param {Machine} machine
 * @param {boolean} dedicated
 * @param {number} sandboxes
 * @param {number} hours
 */
export function receipt(rates, machine, dedicated, sandboxes, hours) {
  const { cpu, memory, diskGB, volumeGB } = machine;
  if (dedicated && cpu % range.dedicatedStep) throw new Error('Dedicated CPUs require pairs of vCPUs');
  const costs = hourlyBreakdown(rates, cpu, memory, diskGB, dedicated);
  const volume = rates.volumeStorage;
  if (volumeGB < 0 || volumeGB > volumeLimit(volume.bytesPerGb)) throw new Error('Outside the account volume allowance');
  const periodHours = DAYS * HOURS_PER_DAY;
  const storage = volumeGB * volume.usdPerGbMonth * periodHours / volume.hoursPerMonth;
  const bill = estimate({ sandboxes, hours, hourly: costs.hourly, storage, diskGB });
  const items = [
    { id: 'cpu', name: `${cpu} ${dedicated ? 'dedicated' : 'shared'} vCPU`, cost: costs.processor * bill.machineHours },
    { id: 'ram', name: `${memory} GiB memory`, cost: costs.memory * bill.machineHours },
    { id: 'disk', name: `${diskGB} GiB sandbox disk`, cost: costs.disk * bill.machineHours },
    { id: 'minimum', name: 'To reach minimum', cost: costs.minimum * bill.machineHours },
  ];
  const day = priceLines(items.map(item => item.cost / DAYS), storage / DAYS, bill.usage / DAYS);
  const month = priceLines(items.map(item => item.cost), storage, bill.usage);
  const volumeRow = { id: 'volume', name: `${number(volumeGB)} GB in volumes` };
  const lines = [...items, volumeRow].map(({ id, name }, i) => ({ id, name, day: day[i], month: month[i] }));
  return { ...bill, machine, dedicated, rates, lines, periodHours };
}

/** @param {Meter} rates */
export function examples(rates) {
  const { budget, machine, workday, sandboxes, hours } = workload;
  const perSandbox = receipt(rates, machine, false, 1, workday).month;
  const count = Math.floor(budget / perSandbox);
  return [receipt(rates, machine, false, count, workday), receipt(rates, machine, false, sandboxes, hours)];
}
