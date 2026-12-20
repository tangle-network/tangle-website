import { PLANS, sandboxesAtOnce } from '../../data/plans.mjs';
import { hourlyBreakdown } from '../../data/sandbox-hour.mjs';
import { priceLines } from '../../data/price-lines.mjs';
import { workload, range, shapes, HOURS_PER_DAY } from '../../data/sandbox-sizes.mjs';

export const DAYS = workload.days;
const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
/** @param {number} n */
export const money = (n) => dollars.format(n);
export const number = new Intl.NumberFormat('en-US').format;

/** @param {number} n */
export const unitPrice = n => '$' + Number(n.toFixed(6));

// https://id.tangle.tools/v1/plans owns plan fees, included credit and concurrency.
const plans = PLANS.map((plan) => ({
  name: plan.name,
  fee: plan.monthlyPriceCents / 100,
  credit: plan.creditsPerMonth / 100,
  atOnce: sandboxesAtOnce(plan.features[0]),
})).sort((a, b) => a.fee - b.fee);

/**
 * Apply one month's included credit once, up to the cost of actual usage.
 * @param {{sandboxes:number, hours:number, hourly:number, storage?:number}} input
 */
export function estimate({ sandboxes, hours, hourly, storage = 0 }) {
  const plan = plans.find((p) => p.atOnce === null || sandboxes <= p.atOnce);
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
 * The disk follows running time. The volume holds the same number of bytes
 * per sandbox throughout the period, including when compute is stopped.
 * https://sandbox.tangle.tools/v1/pricing/sandboxes (volumeStorage)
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
  const storedHours = sandboxes * DAYS * HOURS_PER_DAY;
  const storage = volumeGB * volume.usdPerGbMonth * storedHours / volume.hoursPerMonth;
  const bill = estimate({ sandboxes, hours, hourly: costs.hourly, storage });
  const items = [
    { id: 'cpu', name: `${cpu} ${dedicated ? 'dedicated' : 'shared'} vCPU`, cost: costs.processor * bill.machineHours },
    { id: 'ram', name: `${memory} GiB memory`, cost: costs.memory * bill.machineHours },
    { id: 'disk', name: `${diskGB} GiB sandbox disk`, cost: costs.disk * bill.machineHours },
    { id: 'minimum', name: 'Hourly minimum', cost: costs.minimum * bill.machineHours },
    { id: 'volume', name: `${number(volumeGB)} GB volume`, cost: storage },
  ];
  const day = priceLines(items.map((item) => item.cost / DAYS), bill.usage / DAYS);
  const month = priceLines(items.map((item) => item.cost), bill.usage);
  const lines = items.map(({ id, name }, i) => ({ id, name, day: day[i], month: month[i] }));
  return { ...bill, machine, dedicated, rates, lines, storedHours };
}

/** @param {Meter} rates */
export function examples(rates) {
  const { budget, machine, workday, sandboxes, hours } = workload;
  const perSandbox = receipt(rates, machine, false, 1, workday).month;
  const count = Math.floor(budget / perSandbox);
  return [receipt(rates, machine, false, count, workday), receipt(rates, machine, false, sandboxes, hours)];
}

/**
 * Public workload fields shared by the receipt, the print link and /pricing/.
 * @param {string} text
 * @param {{min:number,max:number,step:number}} bounds
 */
export function inRange(text, { min, max, step }) {
  return /^\d+(\.\d+)?$/.test(text) && +text >= min && +text <= max && Number.isInteger(+text / step);
}

/**
 * @param {URLSearchParams} params
 * @param {number} maxDisk
 */
export function linkedWorkload(params, maxDisk) {
  const count = params.get('sandboxes') ?? params.get('agents') ?? '';
  const time = params.get('hours') ?? '';
  if (!inRange(count, range.sandboxes) || !inRange(time, range.hours)) return;
  const size = shapes.find(s => s.name === params.get('size')) ?? workload.machine;
  const d = params.get('disk') ?? '';
  const v = params.get('volume') ?? '';
  return {
    shape: size.name, sandboxes: +count, hours: +time,
    machine: {
      cpu: size.cpu, memory: size.memory,
      diskGB: inRange(d, { ...range.diskGB, max: maxDisk }) ? +d : workload.machine.diskGB,
      volumeGB: inRange(v, range.volumeGB) ? +v : workload.machine.volumeGB,
    },
  };
}
