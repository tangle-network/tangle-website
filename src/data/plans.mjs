/**
 * Shared platform plans, as the website states them.
 *
 * The identity service publishes the plans at PLANS_URL. `pnpm check:plans`
 * (scripts/check-plans.mjs) runs before every deploy and fails when a price,
 * credit or feature here differs from that response, or when the built
 * homepage does not render them. Change a plan there first; this file follows.
 */

export const PLANS_URL = 'https://id.tangle.tools/v1/plans';

export const PLANS = [
  {
    id: 'free',
    name: 'Pay as you go',
    monthlyPriceCents: 0,
    creditsPerMonth: 0,
    popular: false,
    features: ['100 concurrent sandboxes', '3 snapshots per sandbox', '100 GiB egress per account each month, refused beyond it, never charged'],
  },
  {
    id: 'pro',
    name: 'Pro',
    monthlyPriceCents: 2999,
    creditsPerMonth: 2999,
    popular: true,
    features: ['Unlimited sandboxes', '10 snapshots per sandbox', '2 TB egress per account each month, then $0.05/GB'],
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
 * - "100 concurrent sandboxes" is printed "100 sandboxes at a time", and "Unlimited sandboxes" is printed "No plan limit on
 *   sandboxes at a time": the website states no concurrency number for Pro and Team and never prints "unlimited".
 * Sandbox hardware per plan (vCPU, memory, disk) is not printed anywhere, until a production create shows the machine the
 * plan table serves (board #11753).
 */
export const FEATURE_WORDING = new Map([
  ['100 concurrent sandboxes', '100 sandboxes at a time'],
  ['Unlimited sandboxes', 'No plan limit on sandboxes at a time'],
]);

/**
 * The plan's features as the website prints them: the served feature, and the words printed for it.
 * @param {{ features: string[] }} plan
 * @returns {{ feature: string, text: string }[]}
 */
export const shownFeatures = (plan) => plan.features.map((feature) => ({ feature, text: FEATURE_WORDING.get(feature) ?? feature }));

/**
 * How the /pricing comparison table prints a served feature: the row it belongs to and the words in that plan's cell. The
 * row's label names what the feature counts, so the cell holds only the plan's value ("100", "No plan limit", "2 TB, then
 * $0.05/GB"). `pnpm check:plans` reads a cell marked data-plan-row against these same words.
 * @type {{ row: string, label: string, read: (feature: string) => string | undefined }[]}
 */
export const FEATURE_ROWS = [
  { row: 'concurrent', label: 'Sandboxes at a time', read: (f) => (f === 'Unlimited sandboxes' ? 'No plan limit' : /^(\d+) concurrent sandboxes?$/.exec(f)?.[1]) },
  { row: 'snapshots', label: 'Snapshots per sandbox', read: (f) => /^(\d+) snapshots per sandbox$/.exec(f)?.[1] },
  { row: 'egress', label: 'Data out each month', read: (f) => { const m = /^(\d+ (?:GiB|TB)) egress per account each month, (.+)$/.exec(f); return m ? `${m[1]}, ${m[2]}` : undefined; } },
];

/**
 * A served feature as the comparison table prints it. A feature no row reads stops the build: the catalog changed and the
 * table has not followed.
 * @param {string} feature
 * @returns {{ row: string, text: string }}
 */
export function featureCell(feature) {
  for (const { row, read } of FEATURE_ROWS) {
    const text = read(feature);
    if (text) return { row, text };
  }
  throw new Error(`plans: no comparison row reads the feature "${feature}"`);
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

/** The site's one answer to "is there free credit?". */
export const noFreeCredit = (usd) => `No. ${firstTopupSentence(usd)}`;

/** "$29.99" or "$0": the price the way the plans page prints it. */
export function formatUsdCents(cents) {
  const dollars = cents / 100;
  return Number.isInteger(dollars) ? `$${dollars}` : `$${dollars.toFixed(2)}`;
}

export function planPrice(plan) {
  return formatUsdCents(plan.monthlyPriceCents);
}

/**
 * How many sandboxes a plan's served concurrency feature allows at once ("100 concurrent sandboxes" is 100), or null for
 * a plan with no plan limit ("Unlimited sandboxes"). Any other wording is a catalog change this site has not followed.
 * @param {string} feature
 * @returns {number | null}
 */
export function sandboxesAtOnce(feature) {
  if (feature === 'Unlimited sandboxes') return null;
  const match = /^(\d+) concurrent sandboxes?$/.exec(feature);
  if (!match) throw new Error(`plans: "${feature}" is not a concurrency feature this site reads`);
  return Number(match[1]);
}
