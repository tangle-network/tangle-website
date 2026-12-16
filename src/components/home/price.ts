// Keep all estimates on the same rate card as the pricing page.
// https://sandbox.tangle.tools/v1/pricing/sandboxes publishes the meter's USD hourly rates.
type Rates = {
  cpuCoreHourUsd: number;
  memoryGBHourUsd: number;
  diskGBHourUsd: number;
  minChargeHourUsd: number;
};

export async function sandboxRates(): Promise<Rates> {
  const response = await fetch('https://sandbox.tangle.tools/v1/pricing/sandboxes');
  if (!response.ok) throw new Error(`Sandbox pricing returned ${response.status}`);
  const pool = (await response.json()).pools?.general;
  const required: (keyof Rates)[] = ['cpuCoreHourUsd', 'memoryGBHourUsd', 'diskGBHourUsd', 'minChargeHourUsd'];
  if (!pool || !required.every(key => Number.isFinite(pool[key]) && pool[key] >= 0)) {
    throw new Error('Incomplete sandbox rate card');
  }
  return pool;
}

// A machine pays the hourly minimum or the sum of its resources, whichever is higher.
export function hourlyPrice(rate: Rates, cpu: number, memoryGB: number, diskGB: number) {
  return Math.max(rate.minChargeHourUsd,
    cpu * rate.cpuCoreHourUsd + memoryGB * rate.memoryGBHourUsd + diskGB * rate.diskGBHourUsd);
}

export function estimatedCompute(hourly: number, minutes: number, runs: number) {
  const amount = hourly * minutes * runs / 60;
  if (!Number.isFinite(amount) || amount < 0) return '—';
  if (amount > 0 && amount < .01) return 'Under $0.01';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
}

// The home's one action: opens the Sign Up form directly and lands on New sandbox once the account exists.
export const SIGN_UP = 'https://sandbox.tangle.tools/login?mode=signup&returnTo=%2Fdashboard%2Fnew&utm_source=tangle-website';
