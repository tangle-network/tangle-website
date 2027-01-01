// Every price on the site comes from the live Sandbox rate card at build time. This stops a build, and so a publish, when a
// rate is missing, zero, or ten times more or less than in the card saved in src/data/benchmarks/sandbox.json.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const SAVED = 'src/data/benchmarks/sandbox.json';
const RATES = ['cpuCoreHourUsd', 'dedicatedCpuCoreHourUsd', 'memoryGBHourUsd', 'diskGBHourUsd', 'minChargeHourUsd'];

/**
 * @template {Record<string, unknown>} T
 * @param {T | undefined} pool The live card's general pool.
 * @returns {T}
 */
export function checkedRates(pool, root = process.cwd()) {
  const saved = JSON.parse(readFileSync(join(root, SAVED), 'utf8')).rate_card;
  for (const name of RATES) {
    const live = pool?.[name];
    if (typeof live !== 'number' || !Number.isFinite(live) || live <= 0) throw new Error(`The live Sandbox rate card has no usable ${name}: ${live}`);
    if (live >= saved[name] * 10 || live <= saved[name] / 10) {
      throw new Error(`The live Sandbox rate card says ${name} is ${live}; the card saved on ${saved.fetched_at.slice(0, 10)} says ${saved[name]}. If the new price is right, save it in rate_card in ${SAVED}.`);
    }
  }
  return /** @type {T} */ (pool);
}
