// Every price on the site comes from the live Sandbox rate card at build time. This stops a build, and so a publish, when a
// rate is missing, zero, or ten times more or less than in the card saved in src/data/benchmarks/sandbox.json.
// A rate that moved by more than a third is printed in the build log and stops nothing.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const SAVED = 'src/data/benchmarks/sandbox.json';
const RATES = ['cpuCoreHourUsd', 'dedicatedCpuCoreHourUsd', 'memoryGBHourUsd', 'diskGBHourUsd', 'minChargeHourUsd'];
const printed = new Set();

/**
 * @template {Record<string, unknown>} T
 * @param {T | undefined} pool The live card's general pool.
 * @returns {T}
 */
export function checkedRates(pool, root = process.cwd()) {
  const saved = JSON.parse(readFileSync(join(root, SAVED), 'utf8')).rate_card;
  const day = saved.fetched_at.slice(0, 10);
  for (const name of RATES) {
    const live = pool?.[name];
    if (typeof live !== 'number' || !Number.isFinite(live) || live <= 0) throw new Error(`The live Sandbox rate card has no usable ${name}: ${live}`);
    if (live >= saved[name] * 10 || live <= saved[name] / 10) {
      throw new Error(`The live Sandbox rate card says ${name} is ${live}; the card saved on ${day} says ${saved[name]}. If the new price is right, save it in rate_card in ${SAVED}.`);
    }
    if (Math.abs(live / saved[name] - 1) > 1 / 3 && !printed.has(name)) {
      printed.add(name);
      console.log(`rate-check: ${name} was ${saved[name]} on ${day} and is ${live} now.`);
    }
  }
  return /** @type {T} */ (pool);
}
