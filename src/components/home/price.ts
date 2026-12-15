// The price rule beside the one action, read from the live Sandbox price list at build time,
// so the page and the price list cannot disagree.
export async function hourlyFrom() {
  const response = await fetch('https://sandbox.tangle.tools/v1/pricing/sandboxes');
  if (!response.ok) throw new Error(`Sandbox pricing returned ${response.status}`);
  const rate = (await response.json()).pools.general;
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 4 }).format(rate.minChargeHourUsd);
}

// The home's one action: opens the Sign Up form directly and lands on New sandbox once the account exists.
export const SIGN_UP = 'https://sandbox.tangle.tools/login?mode=signup&returnTo=%2Fdashboard%2Fnew&utm_source=tangle-website';
