// The hourly price of the standard machine, Tangle's and each rival's, from one place. Tangle's comes from the live rate
// card (components/home/price.ts); a rival's from the figures rival-facts.ts records with the page each came from and the
// day it was read (CHECKED). The home page's "Why Tangle" block and the /pricing chart both draw from here, so the two
// can never disagree.
import { SANDBOX_RIVALS, CHECKED, type Cell } from './rival-facts';
import { STANDARD, standardHour, type Rates } from '../components/home/price';

export { CHECKED };

/** The first dollar figure in a rival's recorded cell: its per-hour rate, which rival-facts.ts always states first. */
function figure(slug: string, row: 'cpu' | 'memory') {
  const rival = SANDBOX_RIVALS.find((r) => r.slug === slug);
  const cell: Cell | undefined = rival?.cells[row];
  const value = Number(/\$(\d+(?:\.\d+)?)/.exec(cell?.v ?? '')?.[1]);
  if (!rival || !cell?.src || !Number.isFinite(value)) throw new Error(`price-chart: rival-facts has no hourly ${row} rate for "${slug}"`);
  return { value, name: rival.name, src: cell.src };
}

/** Vercel bills a vCPU only while it is busy; the chart states the share of the time it assumes. */
export const VERCEL_ACTIVE = 0.25;
const share = (fraction: number) => ({ 0.25: 'a quarter', 0.5: 'half', 0.75: 'three quarters' } as Record<number, string>)[fraction] ?? `${fraction * 100}%`;

export type Bar = { id: string; label: string; hourly: number; tangle: boolean; note?: string; src?: string };

/** A rival's hourly price for a machine of `cpu` vCPUs and `memoryGB` of memory, CPU busy `active` of the time. */
export function rivalHourly(slug: string, cpu: number, memoryGB: number, active = 1) {
  return cpu * figure(slug, 'cpu').value * active + memoryGB * figure(slug, 'memory').value;
}

/** A rival's recorded cell for a row (its own words, and the page they came from), for the tables that quote it. */
export function rivalCell(slug: string, row: keyof NonNullable<(typeof SANDBOX_RIVALS)[number]>['cells']) {
  const cell = SANDBOX_RIVALS.find((r) => r.slug === slug)?.cells[row];
  if (!cell?.src) throw new Error(`price-chart: rival-facts has no sourced "${row}" cell for "${slug}"`);
  return { v: cell.v, src: cell.src };
}

/** The page a rival's price was read from, and its name. */
export function rivalSource(slug: string) {
  const { name, src } = figure(slug, 'cpu');
  return { name, src };
}

function rivalBar(slug: string, label?: string, active = 1, note?: string): Bar {
  const cpu = figure(slug, 'cpu');
  return {
    id: slug, label: label ?? cpu.name, tangle: false, note, src: cpu.src,
    hourly: rivalHourly(slug, STANDARD.cpu, STANDARD.memoryGB, active),
  };
}

/** E2B and Daytona against Tangle on shared cores: the home page's block. */
export function homeBars(rates: Rates): Bar[] {
  return [
    { id: 'tangle', label: 'Tangle', hourly: standardHour(rates), tangle: true },
    rivalBar('e2b'),
    rivalBar('daytona'),
  ];
}

/** Every bar of the /pricing chart, cheapest first. */
export function priceBars(rates: Rates): Bar[] {
  return [
    { id: 'tangle', label: 'Tangle, shared cores', hourly: standardHour(rates), tangle: true },
    { id: 'tangle-dedicated', label: 'Tangle, dedicated cores', hourly: standardHour(rates, true), tangle: true },
    rivalBar('e2b'),
    rivalBar('daytona'),
    rivalBar('modal'),
    rivalBar('vercel', 'Vercel Sandbox', VERCEL_ACTIVE, `Vercel bills CPU only while busy; we assumed ${share(VERCEL_ACTIVE)} of the time.`),
  ].sort((a, b) => a.hourly - b.hourly);
}
