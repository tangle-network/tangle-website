// Writes public/benchmarks/sandbox/weeks.json, the one source of the numbers on /benchmarks/sandbox/ and in llms.txt:
// the production feed's own weekly rows for create, first command and resume. Run it after a week has ended.
//   node scripts/pull-first-command-weeks.mjs
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';

const FEED = 'https://facts.tangle.tools/sandbox.json';
const OPERATIONS = { create: ['sandbox_create', 'provision_ms'], command: ['create_first_command', 'create_to_first_command_ms'], resume: ['lifecycle_waterfall', 'resume_ms'] };
// The page shows December 2026 week by week, from the week that holds December 1.
const SINCE = '2026-11-30';

const response = await fetch(FEED);
if (!response.ok) throw new Error(`${FEED} answers ${response.status}`);
const body = Buffer.from(await response.arrayBuffer());
const { published_at, step_results: steps } = JSON.parse(body);
const weeks = ([journey, field]) => Object.fromEntries(['all', 'eu1', 'us1'].map((region) => {
  const series = steps.series.filter((s) => s.journey === journey && s.field === field && s.image === 'base' && s.runtime === 'firecracker' && s.region === region);
  if (series.length !== 1) throw new Error(`${series.length} series for ${journey} ${field} ${region}`);
  // The feed's own row, plus the days of that week on which it has runs.
  const days = (from) => series[0].days.map(([day]) => day).filter((day) => day >= from && Date.parse(day) < Date.parse(from) + 7 * 86400000);
  return [region, series[0].weeks.filter(([from]) => from >= SINCE).map((row) => ({ ...Object.fromEntries(steps.columns.map((name, i) => [name, row[i]])), days: days(row[0]) }))];
}));
const out = {
  feed: FEED, published_at, feed_sha256: createHash('sha256').update(body).digest('hex'), rows_to: steps.to,
  image: 'base', runtime: 'firecracker', basis: steps.basis,
  ...Object.fromEntries(Object.entries(OPERATIONS).map(([name, operation]) => [name, weeks(operation)])),
};
writeFileSync(new URL('../public/benchmarks/sandbox/weeks.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
console.log(`weeks.json: feed of ${published_at}, rows to ${steps.to}`);
