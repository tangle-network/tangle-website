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
