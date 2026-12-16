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
    features: ['1 concurrent sandbox', '3 snapshots per sandbox', '100 GiB egress per account each month, refused beyond it, never charged'],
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
 * New accounts start with no credit: the first sandbox create is refused (HTTP 402) until the owner adds prepaid credit.
 * The smallest top-up Platform accepts, in dollars: agent-container products/platform/api/src/routes/billing/topup-routes.ts
 * (`amount` min 1) and products/platform/web/src/client/pages/Billing.formatters.ts (CUSTOM_TOPUP_MIN).
 */
export const MIN_TOPUP_USD = 1;

/** The site's one answer to "is there free credit?". */
export const NO_FREE_CREDIT = `No. A new account starts with no credit, so its first sandbox create is refused until you add prepaid credit, from $${MIN_TOPUP_USD}`;

/** "$29.99" or "$0": the price the way the plans page prints it. */
export function formatUsdCents(cents) {
  const dollars = cents / 100;
  return Number.isInteger(dollars) ? `$${dollars}` : `$${dollars.toFixed(2)}`;
}

export function planPrice(plan) {
  return formatUsdCents(plan.monthlyPriceCents);
}

/**
 * A plan feature reads "<figure> <what>[, <condition>]" ("2 TB egress per account each month, then $0.05/GB").
 * The home page's matrix prints the figure and the condition; its row label says the "what".
 * A feature that does not read that way is printed whole, so the page never claims more than the plan says.
 */
const FIGURE = /^(Unlimited|\d+(?:\.\d+)?(?: (?:GiB|TB))?)\s+(.+)$/;
export function featureParts(feature) {
  const match = FIGURE.exec(feature);
  if (!match) return { figure: feature, condition: '' };
  const [, ...rest] = match[2].split(', ');
  return { figure: match[1], condition: rest.join(', ') };
}

/** The visible text of a home-page matrix cell for this feature: its figure, then its condition when it has one. */
export function featureCellText(feature) {
  const { figure, condition } = featureParts(feature);
  return condition ? `${figure} ${condition}` : figure;
}
