// The weekly rows behind /benchmarks/sandbox/ (public/benchmarks/sandbox/weeks.json, from scripts/pull-first-command-weeks.mjs).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const DAY = 86400000;
const day = (time, options) => new Date(time).toLocaleDateString('en-US', { timeZone: 'UTC', ...options });

/** "December 21–27", or "December 28 – January 3" across two months. */
function span(from, to) {
  const [a, b] = [from, to].map((time) => ({ month: day(time, { month: 'long' }), date: day(time, { day: 'numeric' }) }));
  if (from === to) return `${a.month} ${a.date}`;
  return a.month === b.month ? `${a.month} ${a.date}–${b.date}` : `${a.month} ${a.date} – ${b.month} ${b.date}`;
}

/** @typedef {{ from: string, full: boolean, running: boolean, days: number, ownDays: number, dates: string, year: string, month: string, n: number, attempts: number, failed: number, failedElsewhere: number, unrecorded: number, median: number, slowest: number, eu1: number, us1: number }} Week */

/**
 * One operation's weeks, oldest first. A full week had ended before the feed was published and has runs of the three operations on at least six of its seven days. Any other week goes by the days it has.
 * @returns {Week[]}
 */
export function operationWeeks(record, operation) {
  return record[operation].all.map((row) => {
    const from = Date.parse(row.from), region = (cell) => record[operation][cell].find((r) => r.from === row.from)?.attempts ?? 0;
    const days = [...new Set(['create', 'command', 'resume'].flatMap((name) => record[name].all.find((r) => r.from === row.from)?.days ?? []))].sort(), ended = from + 7 * DAY <= Date.parse(record.published_at);
    const full = ended && days.length >= 6;
    const [first, last] = full ? [from, from + 6 * DAY] : [days[0], days.at(-1)].map((d) => Date.parse(d));
    return { from: row.from, full, running: !ended, days: days.length, ownDays: row.days.length, dates: span(first, last), year: day(last, { year: 'numeric' }), month: day(last, { month: 'short', year: 'numeric' }), n: row.n, attempts: row.attempts, failed: row.failed_at + row.failed_before, failedElsewhere: row.failed_after, unrecorded: row.unrecorded, median: row.p50_ms, slowest: row.max_ms, eu1: region('eu1'), us1: region('us1') };
  });
}

/** The rule, fixed in advance: the newest full week, both regions, every verified run. @returns {Week} */
export const newestFullWeek = (record, operation) => operationWeeks(record, operation).filter((w) => w.full).at(-1);

export const readWeeks = (root = '.') => JSON.parse(readFileSync(join(root, 'public/benchmarks/sandbox/weeks.json'), 'utf8'));

const number = (n) => n.toLocaleString('en-US');

/** The sentence to quote, with its dates and its number of starts: the page's description and llms.txt carry it. */
export const quotable = (w) => `Tangle Sandbox took ${number(w.median)} ms at the median from create to a successful command: ${w.failed ? `${number(w.attempts - w.failed)} of ${number(w.attempts)} verified starts on Firecracker succeeded` : `${number(w.attempts)} verified starts on Firecracker`}, ${w.dates}, ${w.year}.${w.failed ? '' : ' None failed.'}`;

export const firstCommandWeek = (root) => quotable(newestFullWeek(readWeeks(root), 'command'));
