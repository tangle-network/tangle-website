import { workload } from './sandbox-sizes.mjs';

// https://sandbox.tangle.tools/v1/pricing/sandboxes publishes the general pool's
// shared and dedicated CPU, memory, disk and minimum rates. The meter sums before flooring:
// https://github.com/tangle-network/agent-container/blob/621d526a4376385fd207f8746a5b4f00e8b56bad/products/sandbox/api/src/pricing-engine.ts#L349-L377
// The API's GB fields bill machine memory and disk in GiB (MiB divided by 1,024).
// https://github.com/tangle-network/agent-container/blob/621d526a4376385fd207f8746a5b4f00e8b56bad/products/sandbox/api/src/routes/sandbox-meta.ts#L195-L205
// https://github.com/tangle-network/agent-container/blob/621d526a4376385fd207f8746a5b4f00e8b56bad/products/sandbox/api/src/services/quota.ts#L83-L86
// https://docs.tangle.tools/sandbox/cost#what-you-pay-for separates Router inference and BYOK from machine time.
/**
 * @typedef {{cpuCoreHourUsd:number, dedicatedCpuCoreHourUsd?:number, memoryGBHourUsd:number, diskGBHourUsd:number, minChargeHourUsd:number}} Rates
 */
/**
 * @param {Rates} rate
 * @param {number} cpu
 * @param {number} memoryGB
 * @param {number} diskGB
 * @param {boolean} [dedicated]
 * @param {number} [share] The part of the listed rates the plan pays. The minimum is never reduced.
 */
export function hourlyBreakdown(rate, cpu, memoryGB, diskGB, dedicated = false, share = 1) {
  const core = dedicated ? rate.dedicatedCpuCoreHourUsd : rate.cpuCoreHourUsd;
  if (core === undefined) throw new Error('Missing CPU rate');
  const processor = cpu * core * share;
  const memory = memoryGB * rate.memoryGBHourUsd * share;
  const disk = diskGB * rate.diskGBHourUsd * share;
  const subtotal = processor + memory + disk;
  const hourly = Math.max(rate.minChargeHourUsd, subtotal);
  return { processor, memory, disk, minimum: hourly - subtotal, hourly };
}

/**
 * @param {Rates} rate
 * @param {number} cpu
 * @param {number} memoryGB
 * @param {number} diskGB
 */
export function hourlyPrice(rate, cpu, memoryGB, diskGB, dedicated = false) {
  return hourlyBreakdown(rate, cpu, memoryGB, diskGB, dedicated).hourly;
}

/** The editable small-machine example shared by the homepage and pricing estimator. */
export const STANDARD_MACHINE = {
  cpu: workload.machine.cpu,
  memoryGB: workload.machine.memory,
  diskGB: workload.machine.diskGB,
};

/**
 * One component rate from the rate card (per vCPU-hour, per GiB-hour), to six decimal places with no padded zeros:
 * 0.0104456 is "$0.010446" and 0.0313 is "$0.0313". At this precision the printed rates multiply out to the machine
 * price hourLabel prints; at four places the standard machine comes to $0.0512 against $0.0513.
 * @param {number} rate
 */
export const rateLabel = (rate) => `$${Number(rate.toFixed(6))}`;

// Sandbox disk went from $0.0007344571932921447 to $0.00010958904109589041 per GiB-hour in production on 23 December 2026
// (agent-container c58925e8, first served that day). 730 hours make a month.
const DISK_CUT = { day: '23 December 2026', before: '$0.54', now: '$0.08' };
/**
 * What a month of running disk costs and since when, for the places where a reader compares disk prices. Empty once the
 * live rate is another one, so the date never stands beside a price it does not belong to.
 * @param {number} rate per GiB-hour
 */
export const diskSince = (rate) => (`$${(rate * 730).toFixed(2)}` === DISK_CUT.now
  ? `Since ${DISK_CUT.day} a GiB of disk costs ${DISK_CUT.now} for a month of running. Before that it was ${DISK_CUT.before}.` : '');

/** @param {number} hourly */
export function hourLabel(hourly) {
  return `$${hourly.toFixed(hourly < 1 ? 4 : 2)}`;
}

/**
 * The two sandbox prices, named apart. The first is the standard machine on /pricing.
 * The second is the rate card's minimum hourly charge, which a smaller machine can hit.
 * @param {{cpuCoreHourUsd:number, memoryGBHourUsd:number, diskGBHourUsd:number, minChargeHourUsd:number}} rate
 */
export function sandboxPriceSentence(rate) {
  const hour = hourLabel(hourlyPrice(rate, STANDARD_MACHINE.cpu, STANDARD_MACHINE.memoryGB, STANDARD_MACHINE.diskGB));
  return `A ${STANDARD_MACHINE.cpu} vCPU, ${STANDARD_MACHINE.memoryGB} GiB memory, ${STANDARD_MACHINE.diskGB} GiB disk machine is ${hour} an hour on shared cores. The minimum charge is $${rate.minChargeHourUsd.toFixed(2)} an hour.`;
}
