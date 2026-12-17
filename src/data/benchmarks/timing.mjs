// The feed uses nearest rank. Below 20 samples its p95 is the single slowest run.
import { formatSpanDuration as time } from '@tangle-network/charts';

/** @param {{ p50: number, n?: number, p95?: number | null, max?: number | null }} row */
export function timing({ p50, p95, max, n }) {
  const median = `a median of ${time(p50)}`;
  if (!n || !Number.isInteger(n) || n < 0) return median;
  const small = n < 20;
  const tail = small ? max ?? p95 : p95;
  const detail = tail == null ? '' : ` and a ${small ? 'maximum' : 'p95'} of ${time(tail)}`;
  return `${median}${detail} across ${n} ${n === 1 ? 'run' : 'runs'}`;
}

/** @param {{ from: string, to: string }} window */
export function recordDates({ from, to }) {
  const start = from.slice(0, 10), end = to.slice(0, 10);
  return start === end ? start : `${start} to ${end}`;
}
