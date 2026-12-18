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
