// Keep all estimates on the same rate card as the pricing page.
// https://sandbox.tangle.tools/v1/pricing/sandboxes publishes the meter's USD hourly rates.
export type Rates = {
  cpuCoreHourUsd: number;
  dedicatedCpuCoreHourUsd: number;
  memoryGBHourUsd: number;
  diskGBHourUsd: number;
  minChargeHourUsd: number;
};

let served: Promise<Rates> | undefined;
export function sandboxRates(): Promise<Rates> {
  served ??= readRates();
  return served;
}

async function readRates(): Promise<Rates> {
  const response = await fetch('https://sandbox.tangle.tools/v1/pricing/sandboxes');
  if (!response.ok) throw new Error(`Sandbox pricing returned ${response.status}`);
  const pool = (await response.json()).pools?.general;
  const required: (keyof Rates)[] = ['cpuCoreHourUsd', 'dedicatedCpuCoreHourUsd', 'memoryGBHourUsd', 'diskGBHourUsd', 'minChargeHourUsd'];
  if (!pool || !required.every(key => Number.isFinite(pool[key]) && pool[key] >= 0)) {
    throw new Error('Incomplete sandbox rate card');
  }
  return pool;
}

// A machine pays the hourly minimum or the sum of its resources, whichever is higher.
export function hourlyPrice(rate: Rates, cpu: number, memoryGB: number, diskGB: number, dedicated = false) {
  return Math.max(rate.minChargeHourUsd,
    cpu * (dedicated ? rate.dedicatedCpuCoreHourUsd : rate.cpuCoreHourUsd) + memoryGB * rate.memoryGBHourUsd + diskGB * rate.diskGBHourUsd);
}

/** The standard machine every price on the site is quoted for: 2 vCPU, 4 GB of memory, 2 GB of disk. */
export const STANDARD = { cpu: 2, memoryGB: 4, diskGB: 2 } as const;
export const STANDARD_LABEL = `${STANDARD.cpu} vCPU, ${STANDARD.memoryGB} GiB memory, ${STANDARD.diskGB} GB disk`;

/** The standard machine's hourly price on shared cores, or on dedicated whole cores. */
export function standardHour(rate: Rates, dedicated = false) {
  return hourlyPrice(rate, STANDARD.cpu, STANDARD.memoryGB, STANDARD.diskGB, dedicated);
}

/** "5¢" for an hourly price under a dollar, "$1.24" above it. */
export function hourText(hourly: number) {
  return hourly < 1 ? `${Math.round(hourly * 100)}¢` : `$${hourly.toFixed(2)}`;
}

/** "$0.0506": a price to the precision the rate card is quoted in. */
/** An hourly rate in cents to three significant digits: 0.0104454 is "1.04¢", 0.0007345 is "0.0734¢", 0.04 is "4¢". */
export const rateCents = (hourly: number) => `${Number((hourly * 100).toPrecision(3))}¢`;

export const hourExact = (hourly: number) => `$${hourly.toFixed(4)}`;

export function estimatedCompute(hourly: number, minutes: number, runs: number) {
  const amount = hourly * minutes * runs / 60;
  if (!Number.isFinite(amount) || amount < 0) return '—';
  if (amount > 0 && amount < .01) return 'Under $0.01';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
}

export const MODEL_BILLING =
  'Model calls through the Tangle Router are billed separately. With your own key, Claude plan or ChatGPT plan for Codex, Tangle adds no model charge.';

// The home's one action: opens the Sign Up form directly and lands on New sandbox once the account exists.
export const SIGN_UP = 'https://sandbox.tangle.tools/login?mode=signup&returnTo=%2Fdashboard%2Fnew&utm_source=tangle-website';
