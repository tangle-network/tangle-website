// Shared by the pricing calculator and the worked example in llms.txt.
/**
 * @param {{cpuCoreHourUsd:number, dedicatedCpuCoreHourUsd?:number, memoryGBHourUsd:number, diskGBHourUsd:number, minChargeHourUsd:number}} rate
 * @param {number} cpu
 * @param {number} memoryGB
 * @param {number} diskGB
 */
export function hourlyPrice(rate, cpu, memoryGB, diskGB, dedicated = false) {
  const core = dedicated ? rate.dedicatedCpuCoreHourUsd : rate.cpuCoreHourUsd;
  if (core === undefined) throw new Error('Missing CPU rate');
  return Math.max(rate.minChargeHourUsd, cpu * core + memoryGB * rate.memoryGBHourUsd + diskGB * rate.diskGBHourUsd);
}

/** The machine /pricing quotes: 2 vCPU, 4 GB memory, 2 GB disk, shared cores. */
export const STANDARD_MACHINE = { cpu: 2, memoryGB: 4, diskGB: 2 };

/** "5¢" under a dollar, "$1.24" above it. 0.0506 an hour is 5¢. */
export function hourLabel(hourly) {
  return hourly < 1 ? `${Math.round(hourly * 100)}¢` : `$${hourly.toFixed(2)}`;
}

/**
 * The two sandbox prices, named apart. The first is the standard machine on /pricing.
 * The second is the rate card's minimum hourly charge, which a smaller machine can hit.
 * @param {{cpuCoreHourUsd:number, memoryGBHourUsd:number, diskGBHourUsd:number, minChargeHourUsd:number}} rate
 */
export function sandboxPriceSentence(rate) {
  const hour = hourLabel(hourlyPrice(rate, STANDARD_MACHINE.cpu, STANDARD_MACHINE.memoryGB, STANDARD_MACHINE.diskGB));
  return `A ${STANDARD_MACHINE.cpu} vCPU, ${STANDARD_MACHINE.memoryGB} GB memory, ${STANDARD_MACHINE.diskGB} GB disk machine is ${hour} an hour on shared cores. The minimum charge is $${rate.minChargeHourUsd.toFixed(2)} an hour.`;
}
