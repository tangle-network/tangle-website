/**
 * Per-plan sandbox limits, rendered from the services that enforce them and never typed here:
 * - per sandbox (vCPU, memory, disk, longest coding-agent run): LIMITS_URL, which Tangle Sandbox serves from the same
 *   plan table its create path checks against (agent-container PR #27237);
 * - sandboxes running at once per account: Platform's PLANS_URL, `limits.concurrent` (-1 means no cap).
 * A sandbox's own lifetime has no plan cap: the caller sets `maxLifetimeSeconds`.
 *
 * /pricing, llms.txt and llms-full.txt read these at build time. `pnpm check:plans` fetches both sources again and fails
 * when any of the three prints anything else.
 */
import { PLANS, PLANS_URL } from './plans.mjs';

export const LIMITS_URL = 'https://sandbox.tangle.tools/v1/pricing/limits';

/** @param {string} url */
async function getJson(url) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const response = await fetch(url, { headers: { accept: 'application/json' } });
      if (response.status !== 200) throw new Error(`${url} answered ${response.status}`);
      return await response.json();
    } catch (error) {
      if (attempt === 3) throw error;
      await new Promise((resolve) => setTimeout(resolve, 2000 * attempt));
    }
  }
}

/**
 * @typedef {{ id: string, name: string, cpuCores: number, memoryGB: number, diskGB: number, maxAgentRunSeconds: number, concurrent: number }} PlanLimit
 */

/**
 * One row per website plan, joined from the two served bodies.
 * @param {any} sandbox the LIMITS_URL body
 * @param {any} platform the PLANS_URL body
 * @returns {PlanLimit[]}
 */
export function planLimits(sandbox, platform) {
  return PLANS.map((plan) => {
    const box = sandbox?.plans?.[plan.id];
    const served = Array.isArray(platform?.data) ? platform.data.find((p) => p.id === plan.id) : undefined;
    if (!box) throw new Error(`${LIMITS_URL} serves no limits for the plan "${plan.id}"`);
    if (typeof served?.limits?.concurrent !== 'number') throw new Error(`${PLANS_URL} serves no limits.concurrent for the plan "${plan.id}"`);
    for (const key of ['cpuCores', 'memoryGB', 'diskGB', 'maxAgentRunSeconds']) {
      if (typeof box[key] !== 'number') throw new Error(`${LIMITS_URL} plans.${plan.id}.${key} is not a number`);
    }
    return { id: plan.id, name: plan.name, cpuCores: box.cpuCores, memoryGB: box.memoryGB, diskGB: box.diskGB, maxAgentRunSeconds: box.maxAgentRunSeconds, concurrent: served.limits.concurrent };
  });
}

/** @returns {Promise<PlanLimit[]>} */
export async function fetchPlanLimits() {
  const [sandbox, platform] = await Promise.all([getJson(LIMITS_URL), getJson(PLANS_URL)]);
  return planLimits(sandbox, platform);
}

/** @param {number} s */
export const duration = (s) => (s % 3600 === 0 ? `${s / 3600} hours` : s % 60 === 0 ? `${s / 60} minutes` : `${s} seconds`);
/** @param {number} n */
const atOnce = (n) => (n < 0 ? 'No limit' : `${n}`);

/**
 * The /pricing table: [row id, label, the cell text for one plan].
 * @type {[string, string, (l: PlanLimit) => string][]}
 */
export const LIMIT_ROWS = [
  ['vcpu', 'vCPU per sandbox', (l) => `${l.cpuCores}`],
  ['memory', 'Memory per sandbox', (l) => `${l.memoryGB} GiB`],
  ['disk', 'Disk per sandbox', (l) => `${l.diskGB} GiB`],
  ['concurrent', 'Sandboxes running at once', (l) => atOnce(l.concurrent)],
  ['agent-run', 'Longest coding-agent run', (l) => duration(l.maxAgentRunSeconds)],
  ['lifetime', 'Sandbox lifetime', () => 'You set it'],
];

/**
 * The rows the plan component prints under each plan (components/PlanTable.astro, on the home page and /pricing). Sandboxes
 * running at once is not one of them: the plan's own feature line says it ("1 concurrent sandbox"), and a sandbox's
 * lifetime is the same for every plan, so /pricing's questions say it once.
 */
export const PLAN_TABLE_ROWS = LIMIT_ROWS.filter(([row]) => row !== 'concurrent' && row !== 'lifetime');

/**
 * The one sentence llms.txt and llms-full.txt print.
 * @param {PlanLimit[]} limits
 */
export function limitsLine(limits) {
  /** @param {PlanLimit} l */
  const plan = (l) =>
    `${l.name} ${l.cpuCores} vCPU, ${l.memoryGB} GiB memory and ${l.diskGB} GiB disk per sandbox, ${l.concurrent < 0 ? 'no limit on sandboxes running at once' : `${l.concurrent} sandbox${l.concurrent === 1 ? '' : 'es'} running at once`}, coding-agent runs up to ${duration(l.maxAgentRunSeconds)}`;
  return `- Plan limits: ${limits.map(plan).join('; ')}. A sandbox runs as long as the \`maxLifetimeSeconds\` you set; no plan caps it. Served at ${LIMITS_URL} and ${PLANS_URL}.`;
}
