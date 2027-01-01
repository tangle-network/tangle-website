import { stepResult, timeOf } from './benchmark-steps.mjs';
import { KINDS, startKind, startLabel } from '../src/data/benchmarks/starts.mjs';

// Calendar days belong to the benchmark client, in UTC. Keep the calendar even when
// the run yielded to a release. Only observations with a recorded duration enter a percentile.
const DAY = 86_400_000;
const date = (ms) => new Date(ms).toISOString().slice(0, 10);
const dayOf = (r) => r.timestamp.slice(0, 10);
const monday = (day) => date(Date.parse(day) - (new Date(day).getUTCDay() + 6) % 7 * DAY);
const range = (first, last, step) => {
  const result = [];
  for (let ms = Date.parse(first); ms <= Date.parse(last); ms += step * DAY) result.push(date(ms));
  return result;
};
// A create has two lines, one for each way a sandbox starts.
const starts = (label, field, include) => KINDS.map((kind) => [startLabel(label, kind), field, (r) => include(r) && startKind(r) === kind]);
const measures = [
  ['New sandbox, daily', [
    ...starts('New sandbox', 'provision_ms', (r) => r.journey === 'sandbox_create'),
    ...starts('Desktop image', 'create_ms', (r) => r.journey === 'lifecycle_waterfall' && r.sandbox_profile === 'desktop'),
  ]],
  ['First reply, daily', [
    ...starts('First reply, all agents', 'create_to_first_text_ms', (r) => r.journey === 'sandbox_run_stream' && r.benchmark_preset === 'first-text'),
  ]],
  ['Fork a snapshot, daily', [
    ['Fork a snapshot', 'provision_ms', (r) => r.journey === 'snapshot_fork'],
  ]],
];

export function history({ clean, excluded, through, stats, withLabels }) {
  const min = 5;
  const first = clean.map(dayOf).sort()[0];
  const last = through.slice(0, 10);
  if (!first || last < first) throw new Error('No dated measurements in the history window');
  const days = range(first, last, 1);
  const weeks = range(monday(first), monday(last), 7);

  return measures.map(([title, specs]) => {
    const dailySamples = [], weeklySamples = [];
    const lines = specs.map(([label, field, include]) => {
      const attempts = clean.filter(include);
      const usable = attempts.filter((r) => timeOf(r, field) > 0);
      const untimed = attempts.filter((r) => !(timeOf(r, field) > 0));
      const rejected = Object.groupBy(excluded.filter(include), dayOf);
      // Among every attempt, timed or not: `failed` at this step, `notReached` when an earlier step failed, and
      // `runsFailed` when any check of the whole test run failed.
      const count = (rows) => ({ here: 0, unnamed: 0, before: 0, after: 0, passed: 0, ...Object.fromEntries(
        Object.entries(Object.groupBy(rows, (r) => stepResult(r, field))).map(([result, group]) => [result, group.length])) });
      const failures = (rows) => {
        const { here, unnamed, before, passed } = count(rows);
        return {
          failed: here + unnamed, ...(before ? { notReached: before } : {}),
          ...(rows.length > passed ? { runsFailed: rows.length - passed } : {}),
        };
      };
      // Group raw timings each time. Taking a median of daily medians would give
      // the same weight to one test on Monday and a hundred tests on Tuesday.
      const group = (calendar, key, drawn) => {
        const byPeriod = Object.groupBy(usable, key);
        const missing = Object.groupBy(untimed, key);
        const points = [], breaks = [];
        for (const day of calendar) {
          const group = byPeriod[day] ?? [];
          if (group.length < min) { breaks.push(day); continue; }
          const { n, p50, p95, max } = stats(group.map((r) => timeOf(r, field)));
          const measured = new Set(group.map(dayOf)).size;
          const withoutDuration = missing[day] ?? [];
          points.push({
            day, n, p50, p95, max, measured, ...failures([...group, ...withoutDuration]),
            ...(withoutDuration.length ? { untimed: withoutDuration.length } : {}),
          });
          drawn.push(...group);
        }
        return { points, breaks, byPeriod, missing };
      };
      const daily = group(days, dayOf, dailySamples);
      const weekly = group(weeks, (r) => monday(dayOf(r)), weeklySamples);
      const gaps = daily.breaks.map((day) => {
        const sparse = daily.byPeriod[day] ?? [];
        const withheld = rejected[day] ?? [];
        const disturbed = withheld.filter((r) => r.tags.includes('sample:DISTURBED') || r.tags.includes('sample:CLIENT_HELD')).length;
        return { day, ms: sparse.map((r) => Math.round(timeOf(r, field))).sort((a, b) => a - b),
          ...failures([...sparse, ...(daily.missing[day] ?? [])]), untimed: daily.missing[day]?.length ?? 0,
          disturbed, unverified: withheld.length - disturbed };
      });
      const { passed, ...split } = count(attempts);
      const runs = { attempts: attempts.length, failed: attempts.length - passed, ...split };
      return { label, runs, days: daily.points, breaks: daily.breaks, gaps, weeks: weekly.points, weekBreaks: weekly.breaks };
    });
    return { title, lines, first, last, min, ...withLabels(dailySamples), weekly: withLabels(weeklySamples) };
  });
}
