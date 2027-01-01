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
 * @typedef {{ id: string, name: string, cpuCores: number, memoryGB: number, diskGB: number, maxAgentRunSeconds: number | null, concurrent: number }} PlanLimit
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
    for (const key of ['cpuCores', 'memoryGB', 'diskGB']) {
      if (typeof box[key] !== 'number') throw new Error(`${LIMITS_URL} plans.${plan.id}.${key} is not a number`);
    }
    // An absent or null run ceiling means none: the run stops when it finishes, at its dollar cap or at zero balance.
    const run = box.maxAgentRunSeconds ?? null;
    if (run !== null && typeof run !== 'number') throw new Error(`${LIMITS_URL} plans.${plan.id}.maxAgentRunSeconds is neither a number nor null`);
    return { id: plan.id, name: plan.name, cpuCores: box.cpuCores, memoryGB: box.memoryGB, diskGB: box.diskGB, maxAgentRunSeconds: run, concurrent: served.limits.concurrent };
  });
}

/** @returns {Promise<PlanLimit[]>} */
export async function fetchPlanLimits() {
  const [sandbox, platform] = await Promise.all([getJson(LIMITS_URL), getJson(PLANS_URL)]);
  return planLimits(sandbox, platform);
}

/** @param {number} s */
export const duration = (s) => (s % 3600 === 0 ? `${s / 3600} hours` : s % 60 === 0 ? `${s / 60} minutes` : `${s} seconds`);
/** A plan's coding-agent run ceiling in words; null when the platform sets none.
 * @param {number | null} s */
export const runCeiling = (s) => (s === null ? null : duration(s));
/** How a coding-agent run ends, led by the dollar cap, so no page sells a time limit (Drew, 18 Dec 2026).
 * @param {PlanLimit[]} limits */
export function runEnds(limits) {
  const ceilings = [...new Set(limits.map((l) => runCeiling(l.maxAgentRunSeconds)))];
  if (ceilings.length === 1 && ceilings[0] === null) return 'A coding-agent run stops after 1 hour unless you set ttlMs longer, and there is no upper limit. It also stops when it finishes, at your dollar cap or when your balance runs out.';
  const ceiling = ceilings.length === 1 ? `${ceilings[0]} on every plan` : limits.map((l) => `${runCeiling(l.maxAgentRunSeconds) ?? 'none'} on ${l.name}`).join(', ');
  return `A coding-agent run stops when it finishes or at your dollar cap, with a platform ceiling of ${ceiling}.`;
}
/** @param {number} n */
const atOnce = (n) => (n < 0 ? 'No limit' : `${n}`);

/** The two Pay as you go limits, for pages that describe a run alongside a sandbox count.
 * @param {PlanLimit[]} limits
 */
export function payGoLimits(limits) {
  const plan = limits.find((l) => l.id === 'free');
  if (!plan || !Number.isInteger(plan.concurrent) || plan.concurrent < 1) throw new Error(`${PLANS_URL} must give Pay as you go a positive sandbox count`);
  const capacity = plan.concurrent === 1 ? 'one sandbox' : `${plan.concurrent} sandboxes`;
  return { name: plan.name, atOnce: plan.concurrent, capacity, run: runCeiling(plan.maxAgentRunSeconds) };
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
  ['agent-run', 'Longest coding-agent run', (l) => runCeiling(l.maxAgentRunSeconds) ?? 'No limit, 1 hour by default'],
  ['lifetime', 'Sandbox lifetime', () => 'You set it'],
];

/**
 * What the plan component prints about limits: the longest coding-agent run, once above the plans, for every plan that
 * shares it. vCPU, memory and disk per sandbox are served (LIMIT_ROWS above) but not printed on the website until a
 * production create shows the machine the plan table serves (board #11753); a limit that differs between plans, or the
 * number of sandboxes at once, is named in a plan's own feature line.
 */
export const SHARED_LIMIT_ROWS = LIMIT_ROWS.filter(([row]) => row === 'agent-run');

/** Home and pricing show the run length once, only while it is common to every plan.
 * @param {PlanLimit[]} limits
 */
export function sharedAgentRun(limits) {
  const [[id, label, cell]] = SHARED_LIMIT_ROWS;
  const values = [...new Set(limits.map(cell))];
  if (values.length !== 1) throw new Error(`"${label}" differs between plans (${values.join(', ')}). Print it per plan.`);
  return { id, text: values[0] };
}

/**
 * The plan limits llms.txt and llms-full.txt print. It names no machine size and no concurrency for a paid plan.
 * @param {PlanLimit[]} limits
 */
export function limitsLine(limits) {
  const { name, capacity } = payGoLimits(limits);
  return `- On ${name}, you can run ${capacity} at once. ${runEnds(limits)} One API key pays for the sandbox and its model calls. You set the sandbox lifetime separately with \`maxLifetimeSeconds\`. No plan caps it. Served at ${LIMITS_URL} and ${PLANS_URL}.`;
}
