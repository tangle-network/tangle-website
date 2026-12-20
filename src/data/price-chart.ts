// Shared rates for the homepage and the pricing calculator.
import { e2bHourly } from './e2b-bill.mjs';
import { STANDARD, standardHour, type Rates } from '../components/home/price';

export type Bar = { id: string; label: string; hourly: number; tangle: boolean };

export function homeBars(rates: Rates): Bar[] {
  return [
    { id: 'tangle', label: 'Tangle', hourly: standardHour(rates), tangle: true },
    { id: 'e2b', label: 'E2B', hourly: e2bHourly(STANDARD.cpu, STANDARD.memoryGB), tangle: false },
  ];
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
