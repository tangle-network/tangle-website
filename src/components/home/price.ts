import { hourlyPrice, hourLabel, STANDARD_MACHINE, sandboxPriceSentence } from '../../data/sandbox-hour.mjs';
export { hourlyPrice, sandboxPriceSentence };
export const hourText = hourLabel;

// Keep all estimates on the same rate card as the pricing page.
// https://sandbox.tangle.tools/v1/pricing/sandboxes publishes the meter's USD hourly rates.
export type Rates = {
  cpuCoreHourUsd: number;
  dedicatedCpuCoreHourUsd: number;
  memoryGBHourUsd: number;
  diskGBHourUsd: number;
  minChargeHourUsd: number;
  volumeGBMonthUsd: number;
  hoursPerMonth: number;
};

let served: Promise<Rates> | undefined;
export function sandboxRates(): Promise<Rates> {
  served ??= readRates();
  return served;
}

async function readRates(): Promise<Rates> {
  const response = await fetch('https://sandbox.tangle.tools/v1/pricing/sandboxes');
  if (!response.ok) throw new Error(`Sandbox pricing returned ${response.status}`);
  const { pools, volumeStorage } = await response.json();
  const pool = pools?.general;
  const required: (keyof Rates)[] = ['cpuCoreHourUsd', 'dedicatedCpuCoreHourUsd', 'memoryGBHourUsd', 'diskGBHourUsd', 'minChargeHourUsd'];
  if (!pool || !required.every(key => Number.isFinite(pool[key]) && pool[key] >= 0)) {
    throw new Error('Incomplete sandbox rate card');
  }
  if (!(volumeStorage?.usdPerGbMonth >= 0) || !(volumeStorage?.hoursPerMonth > 0)) {
    throw new Error('Incomplete volume storage prices');
  }
  return { ...pool, volumeGBMonthUsd: volumeStorage.usdPerGbMonth, hoursPerMonth: volumeStorage.hoursPerMonth };
}

/** The standard machine every price on the site is quoted for: 2 vCPU, 4 GB of memory, 2 GB of disk. */
export const STANDARD = STANDARD_MACHINE;
export const STANDARD_LABEL = `${STANDARD.cpu} vCPU, ${STANDARD.memoryGB} GiB memory, ${STANDARD.diskGB} GB disk`;

/** The standard machine's hourly price on shared cores, or on dedicated whole cores. */
export function standardHour(rate: Rates, dedicated = false) {
  return hourlyPrice(rate, STANDARD.cpu, STANDARD.memoryGB, STANDARD.diskGB, dedicated);
}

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

/** The plan columns and homepage cards open the same account and plan pages. */
export const planHref = (plan: { monthlyPriceCents: number }) =>
  plan.monthlyPriceCents > 0 ? 'https://id.tangle.tools/app/plans' : SIGN_UP;
