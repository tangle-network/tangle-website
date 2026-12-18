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

/** The two Pay as you go limits, for pages that describe a run alongside a sandbox count.
 * @param {PlanLimit[]} limits
 */
export function payGoLimits(limits) {
  const plan = limits.find((l) => l.id === 'free');
  if (!plan || !Number.isInteger(plan.concurrent) || plan.concurrent < 1) throw new Error(`${PLANS_URL} must give Pay as you go a positive sandbox count`);
  const capacity = plan.concurrent === 1 ? 'one sandbox' : `up to ${plan.concurrent} sandboxes`;
  return { name: plan.name, atOnce: plan.concurrent, capacity, run: duration(plan.maxAgentRunSeconds) };
}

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
 * What the plan component prints about limits: the longest coding-agent run, once above the plans, for every plan that
 * shares it. vCPU, memory and disk per sandbox are served (LIMIT_ROWS above) but not printed on the website until a
 * production create shows the machine the plan table serves (board #11753); a limit that differs between plans, or the
 * number of sandboxes at once, is named in a plan's own feature line.
 */
export const SHARED_LIMIT_ROWS = LIMIT_ROWS.filter(([row]) => row === 'agent-run');

/**
 * The plan limits llms.txt and llms-full.txt print. It names no machine size and no concurrency for a paid plan.
 * @param {PlanLimit[]} limits
 */
export function limitsLine(limits) {
  const { name, capacity } = payGoLimits(limits);
  const runs = [...new Set(limits.map((l) => duration(l.maxAgentRunSeconds)))];
  const run = runs.length === 1
    ? `coding-agent runs can last up to ${runs[0]} on every plan`
    : `coding-agent runs can last up to ${limits.map((l) => `${duration(l.maxAgentRunSeconds)} on ${l.name}`).join(', ')}`;
  return `- On ${name}, you can run ${capacity} at once. Individual ${run}. You set the sandbox lifetime separately with \`maxLifetimeSeconds\`. No plan caps it. Served at ${LIMITS_URL} and ${PLANS_URL}.`;
}
