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

/** One operation's weeks, oldest first. A full week had ended before the feed was published and has runs of the three operations on at least six of its seven days. Any other week goes by the days it has. */
export function operationWeeks(record, operation) {
  return record[operation].all.map((row) => {
    const from = Date.parse(row.from), region = (cell) => record[operation][cell].find((r) => r.from === row.from)?.attempts ?? 0;
    const days = [...new Set(['create', 'command', 'resume'].flatMap((name) => record[name].all.find((r) => r.from === row.from)?.days ?? []))].sort(), ended = from + 7 * DAY <= Date.parse(record.published_at);
    const full = ended && days.length >= 6;
    const [first, last] = full ? [from, from + 6 * DAY] : [days[0], days.at(-1)].map((d) => Date.parse(d));
    return { from: row.from, full, running: !ended, days: days.length, ownDays: row.days.length, dates: span(first, last), year: day(last, { year: 'numeric' }), n: row.n, attempts: row.attempts, failed: row.failed_at + row.failed_before, failedElsewhere: row.failed_after, unrecorded: row.unrecorded, median: row.p50_ms, slowest: row.max_ms, eu1: region('eu1'), us1: region('us1') };
  });
}

/** The rule, fixed in advance: the newest full week, both regions, every verified run. */
export const newestFullWeek = (record, operation) => operationWeeks(record, operation).filter((w) => w.full).at(-1);

export const readWeeks = (root = '.') => JSON.parse(readFileSync(join(root, 'public/benchmarks/sandbox/weeks.json'), 'utf8'));

const number = (n) => n.toLocaleString('en-US');

/** "All 31 verified starts", or "30 of 31 verified starts" when one failed. */
export const startsThatWorked = (w) => `${w.n === w.attempts ? `All ${number(w.n)}` : `${number(w.n)} of ${number(w.attempts)}`} verified starts`;

/** The sentence llms.txt carries. */
export function firstCommandWeek(root) {
  const w = newestFullWeek(readWeeks(root), 'command');
  return `${w.dates}, ${w.year}. Median ${number(w.median)} ms from create to a successful command, slowest ${number(w.slowest)} ms. ${startsThatWorked(w)} on Firecracker returned a successful command.`;
}
