// Facts the first screens print, each from the record the live site already uses.
import benchmarks from '../../../data/benchmarks/sandbox.json';
export { recordedSpan } from './tapes';

// The live price, read at build time from the same endpoint the home page uses.
export async function hourlyPrice() {
  const res = await fetch('https://sandbox.tangle.tools/v1/pricing/sandboxes');
  if (!res.ok) throw new Error(`Sandbox pricing returned ${res.status}`);
  const rate = (await res.json()).pools.general;
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 4 }).format(rate.minChargeHourUsd);
}

const head = (label: string) => {
  const row = benchmarks.headline.find((h) => h.label === label);
  if (!row) throw new Error(`Benchmark headline "${label}" missing`);
  return row;
};
const s1 = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
export const proof = {
  create: s1(head('New sandbox').p50),
  reply: s1(head('First agent reply').p50),
  samples: benchmarks.window.samples.toLocaleString('en-US'),
};

export const SIGNUP = 'https://sandbox.tangle.tools/dashboard/new';
