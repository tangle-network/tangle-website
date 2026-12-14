// The price rule beside the one action, read from the live Sandbox price list at build time,
// the same source the home page uses, so the two cannot disagree.
export async function hourlyFrom() {
  const response = await fetch('https://sandbox.tangle.tools/v1/pricing/sandboxes');
  if (!response.ok) throw new Error(`Sandbox pricing returned ${response.status}`);
  const rate = (await response.json()).pools.general;
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 4 }).format(rate.minChargeHourUsd);
}

// Sign-up, not sign-in: the one action on every lab first screen.
export const SIGN_UP = 'https://id.tangle.tools/login?mode=signup';

// Each page carries two versions of its claim. Without a query string it says only what the recorded
// run shows (each agent's cost while it runs, and a stop on demand). ?cap=platform shows the version
// that needs lane growth-cap-proof's concurrent-stop receipt for the Platform's own dollar cap.
export const CAP_SWITCH = `if (new URLSearchParams(location.search).get('cap') === 'platform') document.documentElement.dataset.cap = 'platform';`;
