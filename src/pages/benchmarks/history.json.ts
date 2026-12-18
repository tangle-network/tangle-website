import type { APIRoute } from 'astro';
import snapshot from '../../data/benchmarks/sandbox.json';

// Publish the same numbers as the charts without requiring a download of the raw run logs.
export const GET: APIRoute = () => Response.json({
  source: snapshot.source,
  ...snapshot.history_window,
  unit: 'ms',
  time_zone: 'UTC',
  week_start: 'Monday',
  aggregation: 'For each point, n counts recorded durations and failed counts failures with a duration. Add untimed to n for total attempts and untimedFailed to failed for total failures. Both optional counts default to zero. Under 20 timings p95 is null and the upper line shows max.',
  missing: 'Periods below min have no point. Gaps list available timings and counts excluded by reason. An empty list and zero counts mean no matching test.',
  trends: snapshot.trends,
});
