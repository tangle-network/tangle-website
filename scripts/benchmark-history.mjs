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
const measures = [
  ['New sandbox, daily', [
    ['New sandbox', 'provision_ms', (r) => r.journey === 'sandbox_create'],
    ['Desktop image', 'create_ms', (r) => r.journey === 'lifecycle_waterfall' && r.sandbox_profile === 'desktop'],
  ]],
  ['First reply, daily', [
    ['First reply, all agents', 'create_to_first_text_ms', (r) => r.journey === 'sandbox_run_stream' && r.benchmark_preset === 'first-text'],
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
      const usable = attempts.filter((r) => r[field] > 0);
      const untimed = attempts.filter((r) => !(r[field] > 0));
      const rejected = Object.groupBy(excluded.filter(include), dayOf);
      // Group raw timings each time. Taking a median of daily medians would give
      // the same weight to one test on Monday and a hundred tests on Tuesday.
      const group = (calendar, key, drawn) => {
        const byPeriod = Object.groupBy(usable, key);
        const missing = Object.groupBy(untimed, key);
        const points = [], breaks = [];
        for (const day of calendar) {
          const group = byPeriod[day] ?? [];
          if (group.length < min) { breaks.push(day); continue; }
          const { n, p50, p95, max } = stats(group.map((r) => r[field]));
          const measured = new Set(group.map(dayOf)).size;
          // Keep n and failed scoped to the durations used for the percentile.
          // An attempt that failed before the first reply still counts as a failure.
          const withoutDuration = missing[day] ?? [];
          points.push({
            day, n, p50, p95, max, measured, failed: group.filter((r) => !r.pass).length,
            ...(withoutDuration.length ? {
              untimed: withoutDuration.length, untimedFailed: withoutDuration.filter((r) => !r.pass).length,
            } : {}),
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
        return { day, ms: sparse.map((r) => Math.round(r[field])).sort((a, b) => a - b),
          failed: sparse.filter((r) => !r.pass).length, untimed: daily.missing[day]?.length ?? 0,
          disturbed, unverified: withheld.length - disturbed };
      });
      return { label, days: daily.points, breaks: daily.breaks, gaps, weeks: weekly.points, weekBreaks: weekly.breaks };
    });
    return { title, lines, first, last, min, ...withLabels(dailySamples), weekly: withLabels(weeklySamples) };
  });
}
