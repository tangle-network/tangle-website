import type { APIRoute } from 'astro';
import snapshot from '../../data/benchmarks/sandbox.json';

// Publish the same numbers as the charts without requiring a download of the raw run logs.
export const GET: APIRoute = () => Response.json({
  source: snapshot.source,
  ...snapshot.history_window,
  unit: 'ms',
  time_zone: 'UTC',
  week_start: 'Monday',
  aggregation: 'For each point, n counts recorded durations and untimed counts attempts without one; add them for total attempts. Fork durations come from forks that finished, including runs that failed a later check; a fork that failed counts as untimed. failed counts attempts whose own step failed, timed or not. notReached counts attempts that failed at an earlier step. runsFailed counts whole test runs that failed any check, at this step or another. The optional counts default to zero. Each line’s runs totals the same split: here and unnamed at this step (unnamed when the record names no step), before it and after it. Under 20 timings p95 is null and the upper line shows max.',
  missing: 'Periods below min have no point. Gaps list available timings and counts excluded by reason. An empty list and zero counts mean no matching test.',
  trends: snapshot.trends,
});
