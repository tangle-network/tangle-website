// The price rule beside the one action, read from the live Sandbox price list at build time,
// so the page and the price list cannot disagree.
async function generalPool() {
  const response = await fetch('https://sandbox.tangle.tools/v1/pricing/sandboxes');
  if (!response.ok) throw new Error(`Sandbox pricing returned ${response.status}`);
  return (await response.json()).pools.general;
}

const usd = (value: number, digits: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);

export async function hourlyFrom() {
  const rate = await generalPool();
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 4 }).format(rate.minChargeHourUsd);
}

// The hourly floor and the three unit rates, as the price list states them (four decimals for the unit rates).
export async function rateCard() {
  const rate = await generalPool();
  return {
    from: usd(rate.minChargeHourUsd, 2),
    units: [
      { label: 'CPU core', value: usd(rate.cpuCoreHourUsd, 4) },
      { label: 'Memory, per GB', value: usd(rate.memoryGBHourUsd, 4) },
      { label: 'Disk, per GB', value: usd(rate.diskGBHourUsd, 4) },
    ],
  };
}

// The home's one action: opens the Sign Up form directly and lands on New sandbox once the account exists.
export const SIGN_UP = 'https://sandbox.tangle.tools/login?mode=signup&returnTo=%2Fdashboard%2Fnew&utm_source=tangle-website';
