/**
 * Shared platform plans, as the website states them.
 *
 * The identity service publishes the plans at PLANS_URL. `pnpm check:plans`
 * (scripts/check-plans.mjs) runs before every deploy and fails when a price,
 * credit or feature here differs from that response, or when the built
 * homepage or pricing page does not render them. Change a plan there first; this file follows.
 */

export const PLANS_URL = 'https://id.tangle.tools/v1/plans';

export const PLANS = [
  {
    id: 'free',
    name: 'Pay as you go',
    monthlyPriceCents: 0,
    creditsPerMonth: 0,
    popular: false,
    features: ['100 concurrent sandboxes, up to 1,000 GiB of disk across running sandboxes', '3 snapshots per sandbox', '100 GiB egress per account each month, refused beyond it, never charged'],
  },
  {
    id: 'pro',
    name: 'Pro',
    monthlyPriceCents: 2999,
    creditsPerMonth: 2999,
    popular: true,
    features: ['Unlimited sandboxes, up to 1,000 GiB of disk across running sandboxes', '10 snapshots per sandbox', '2 TB egress per account each month, then $0.05/GB'],
  },
  {
    id: 'enterprise',
    name: 'Team',
    monthlyPriceCents: 9900,
    creditsPerMonth: 9900,
    popular: false,
    features: ['Unlimited sandboxes', '25 snapshots per sandbox', '2 TB egress per account each month, then $0.04/GB'],
  },
];

/**
 * How the website words the features the identity service serves. `pnpm check:plans` checks the served feature itself
 * against the catalog, so the list cannot drift; the page prints the wording here and the check fails when it prints
 * anything else.
 * - The website says "at a time" for concurrency, states no sandbox count for Pro and Team, and never prints "unlimited".
 * Sandbox hardware per plan (vCPU, memory, disk) is not printed anywhere, until a production create shows the machine the
 * plan table serves (board #11753).
 */
export const FEATURE_WORDING = new Map([
  ['100 concurrent sandboxes, up to 1,000 GiB of disk across running sandboxes', '100 sandboxes at a time, within 1,000 GiB of disk across them'],
  ['Unlimited sandboxes, up to 1,000 GiB of disk across running sandboxes', 'Any number of sandboxes at a time, within 1,000 GiB of disk across them'],
  ['Unlimited sandboxes', 'No plan limit on sandboxes at a time'],
]);

/**
 * The plan's features as the website prints them: the served feature, and the words printed for it.
 * @param {{ features: string[] }} plan
 * @returns {{ feature: string, text: string }[]}
 */
export const shownFeatures = (plan) => plan.features.map((feature) => ({ feature, text: FEATURE_WORDING.get(feature) ?? feature }));

// Sandbox enforces these GPU counts in PLAN_LIMITS.maxAccelerators. The public limits endpoint omits this field.
// https://github.com/tangle-network/agent-container/blob/e3b58b10637f3c121cc2a805bae54eb41ad26118/products/sandbox/api/src/types.ts#L122-L163
/** @type {Record<string, number>} */
const GPUS_PER_SANDBOX = { free: 0, pro: 2, enterprise: 16 };

// The share of the listed vCPU, memory and disk rates each plan pays. The meter takes it off before the hourly minimum
// and never off volumes. The plans endpoint does not serve it: entDiscount in PricingEngine.costPerHour, default 0.85.
// https://github.com/tangle-network/agent-container/blob/6a61f78cd91c8bccfa1a3e6fe17541fe81f1822a/products/sandbox/api/src/pricing-engine.ts#L361-L374
/** @type {Record<string, number>} */
export const COMPUTE_SHARE = { free: 1, pro: 1, enterprise: 0.85 };

/** @param {number} share */
export const computeDiscount = (share) => `${Math.round((1 - share) * 100)}%`;

/**
 * A plan's served features, split into comparable values. Unknown wording, an extra feature or a missing condition
 * needs a new row or a new parser before we publish the plan.
 * @param {typeof PLANS[number]} plan
 */
function comparisonValues(plan) {
  const [concurrency, snapshots, dataOut] = plan.features;
  const atOnce = sandboxesAtOnce(concurrency);
  const runningDisk = runningDiskGiB(concurrency);
  const count = /^(\d+) snapshots per sandbox$/.exec(snapshots)?.[1];
  const transfer = /^(\d+ (?:GiB|TB)) egress per account each month, (?:refused beyond it, never charged|then (\$\d+\.\d{2}\/GB))$/.exec(dataOut);
  const gpus = GPUS_PER_SANDBOX[plan.id];
  const share = COMPUTE_SHARE[plan.id];
  if (plan.features.length !== 3 || !count || !transfer || !Number.isInteger(gpus) || !share) {
    throw new Error(`plans: check the comparison rows for ${plan.id}`);
  }
  return {
    price: planPrice(plan),
    credit: plan.creditsPerMonth ? formatUsdCents(plan.creditsPerMonth) : 'None',
    concurrent: atOnce === null ? 'No plan limit' : String(atOnce),
    runningDisk: runningDisk === null ? 'No plan limit' : `${runningDisk.toLocaleString('en-US')} GiB`,
    snapshots: count,
    gpus: String(gpus),
    compute: share === 1 ? 'Listed rates' : `${computeDiscount(share)} off listed rates`,
    egress: transfer[1],
    overage: transfer[2] ?? 'Blocked',
  };
}

/** The same columns and rows drive the server-rendered comparison and the deploy check. */
export function comparisonRows(plans = PLANS) {
  const columns = plans.map(comparisonValues);
  /** @type {[keyof ReturnType<typeof comparisonValues>, string, number?][]} */
  const rows = [
    ['price', 'Monthly fee'],
    ['credit', 'Monthly usage credit'],
    ['compute', 'CPU, memory and disk'],
    ['concurrent', 'Sandboxes at once', 0],
    ['runningDisk', 'Disk across running sandboxes', 0],
    ['snapshots', 'Snapshots per sandbox', 1],
    ['gpus', 'GPUs per sandbox'],
    ['egress', 'Data out per account each month', 2],
    ['overage', 'Extra data out', 2],
  ];
  return rows.map(([id, label, feature]) => ({
    id, label,
    cells: columns.map((values, index) => ({
      text: values[id],
      feature: feature === undefined ? undefined : plans[index].features[feature],
    })),
  }));
}

/**
 * New accounts start with no credit: the first sandbox create is refused (HTTP 402) until the owner adds prepaid credit.
 * The smallest first top-up a new account is offered is never typed here. Tangle Sandbox's public rate card serves it as
 * `firstTopupMinUsd` (agent-container products/sandbox/api/src/routes/pricing.ts). Platform's top-up route accepts less,
 * but this is the amount the create wall offers. src/data/first-topup.mjs and fetchRates in llms-full.mjs read it at build
 * time; `pnpm check:plans` reads it again and fails when a built page, llms.txt or llms-full.txt states another amount.
 */
export const RATE_CARD_URL = 'https://sandbox.tangle.tools/v1/pricing/sandboxes';

/** The rate card body's first top-up, in dollars, or an error naming what the body lacks. */
export function firstTopupFrom(card) {
  const usd = card?.firstTopupMinUsd;
  if (typeof usd !== 'number' || !(usd > 0)) throw new Error(`${RATE_CARD_URL} serves no positive firstTopupMinUsd`);
  return usd;
}

/** Fetches the rate card's firstTopupMinUsd, trying three times. */
export async function fetchFirstTopupMinUsd() {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const response = await fetch(RATE_CARD_URL, { headers: { accept: 'application/json' } });
      if (response.status !== 200) throw new Error(`${RATE_CARD_URL} answered ${response.status}`);
      return firstTopupFrom(await response.json());
    } catch (error) {
      if (attempt === 3) throw error;
      await new Promise((resolve) => setTimeout(resolve, 2000 * attempt));
    }
  }
}

/** "A new account starts with no credit, ... from $5": the site's one statement of the first top-up. */
export const firstTopupSentence = (usd) =>
  `A new account starts with no credit, so its first sandbox create is refused until you add prepaid credit, from ${formatUsdCents(Math.round(usd * 100))}`;

/** The site's one answer to "how do I pay?". */
export const prepaid = (usd) => `Add ${formatUsdCents(Math.round(usd * 100))} of credit and start your first sandbox`;

/** "$29.99" or "$0": the price the way the plans page prints it. */
export function formatUsdCents(cents) {
  const dollars = cents / 100;
  return Number.isInteger(dollars) ? `$${dollars}` : `$${dollars.toFixed(2)}`;
}

export function planPrice(plan) {
  return formatUsdCents(plan.monthlyPriceCents);
}

/** @param {string} feature */
function concurrencyTerms(feature) {
  const match = /^(?:(\d+) concurrent sandboxes?|Unlimited sandboxes)(?:, up to ([\d,]+) GiB of disk across running sandboxes)?$/.exec(feature);
  if (!match) throw new Error(`plans: "${feature}" is not a concurrency feature this site reads`);
  return { count: match[1], disk: match[2]?.replaceAll(',', '') };
}

/**
 * How many sandboxes a plan's served concurrency feature allows at once ("100 concurrent sandboxes" is 100), or null for
 * a plan with no plan limit ("Unlimited sandboxes"). Any other wording is a catalog change this site has not followed.
 * @param {string} feature
 * @returns {number | null}
 */
export function sandboxesAtOnce(feature) {
  const { count } = concurrencyTerms(feature);
  return count === undefined ? null : Number(count);
}

/**
 * The GiB of disk the same feature allows across an account's running sandboxes, or null for no plan limit.
 * @param {string} feature
 * @returns {number | null}
 */
export function runningDiskGiB(feature) {
  const { disk } = concurrencyTerms(feature);
  return disk === undefined ? null : Number(disk);
}
