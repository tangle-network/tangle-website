// The feed uses nearest rank. Below 20 samples its p95 is the single slowest run.
import { formatSpanDuration as time } from '@tangle-network/charts';

/** @param {{ p50: number, n: number, p95: number | null, max: number }} row */
export function timing({ p50, p95, max, n }) {
  const small = n < 20;
  const tail = small ? max : p95;
  if (!Number.isInteger(n) || n <= 0 || !Number.isFinite(p50) || tail == null || !Number.isFinite(tail)) {
    throw new Error('Incomplete benchmark timing in sandbox.json');
  }
  return `a median of ${time(p50)} and a ${small ? 'maximum' : 'p95'} of ${time(tail)} across ${n} ${n === 1 ? 'run' : 'runs'}`;
}

export const WHEN = /** @type {const} */ ({ ready: 'with a sandbox ready', warm: 'with a prepared one', cold: 'from nothing' });
const list = (/** @type {string[]} */ items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`);
/**
 * Every kind of start in one phrase, or '' when no record says how its sandbox started (src/data/benchmarks/starts.mjs).
 * @param {{ start?: string, p50: number, n: number, p95: number | null, max: number }[]} rows
 */
export const startTimings = (rows) => list(rows.map((r) => `${timing(r)} ${WHEN[/** @type {keyof typeof WHEN} */ (r.start)]}`));
/** @param {{ start?: string, p50: number }[]} rows */
export const startMedians = (rows) => list(rows.map((r) => `${time(r.p50)} ${WHEN[/** @type {keyof typeof WHEN} */ (r.start)]}`));

const calendar = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
});

/** @param {{ from: string, first?: string, to: string }} window */
export function recordDates({ from, first = from, to }, format = 'short') {
  if (format === 'short') return calendar.formatRange(new Date(first), new Date(to));
  const start = first.slice(0, 10), end = to.slice(0, 10);
  return start === end ? start : `${start} to ${end}`;
}
