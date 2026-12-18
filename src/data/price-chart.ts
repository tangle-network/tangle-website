// Shared rates for the two charts, the calculator and the 100-hour example.
import { E2B_CPU_SECOND, E2B_GIB_SECOND } from './e2b-bill.mjs';
import { STANDARD, standardHour, type Rates } from '../components/home/price';

export type Bar = { id: string; label: string; hourly: number; tangle: boolean };

export function e2bHourly(cpu: number, memoryGiB: number) {
  return 3600 * (cpu * E2B_CPU_SECOND + memoryGiB * E2B_GIB_SECOND);
}

export function homeBars(rates: Rates): Bar[] {
  return [
    { id: 'tangle', label: 'Tangle', hourly: standardHour(rates), tangle: true },
    { id: 'e2b', label: 'E2B', hourly: e2bHourly(STANDARD.cpu, STANDARD.memoryGB), tangle: false },
  ];
}

export function priceBars(rates: Rates): Bar[] {
  const [shared, e2b] = homeBars(rates);
  return [
    { ...shared, label: 'Tangle, shared cores' },
    { id: 'tangle-dedicated', label: 'Tangle, dedicated cores', hourly: standardHour(rates, true), tangle: true },
    e2b,
  ].sort((a, b) => a.hourly - b.hourly);
}

/**
 * The smallest plain fraction a price ratio is under, so "under a third" stays true at the served rates: 0.305 is
 * "a third", 0.24 is "a quarter". A ratio of a half or more has no such line, and the build stops.
 */
export function under(ratio: number) {
  const words: [number, string][] = [[1 / 5, 'a fifth'], [1 / 4, 'a quarter'], [1 / 3, 'a third'], [1 / 2, 'half']];
  const word = words.find(([fraction]) => ratio < fraction)?.[1];
  if (!word) throw new Error(`price-chart: Tangle is ${ratio.toFixed(2)} of E2B's hourly rate, so no "under" fraction is true`);
  return word;
}
