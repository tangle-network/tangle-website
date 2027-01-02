// Writes public/benchmarks/sandbox/weeks.json, the one source of the numbers on /benchmarks/sandbox/ and in llms.txt:
// the production feed's own weekly rows for create, first command and resume. Run it after a week has ended.
//   node scripts/pull-first-command-weeks.mjs
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';

const FEED = 'https://facts.tangle.tools/sandbox.json';
const OPERATIONS = { create: ['sandbox_create', 'provision_ms'], command: ['create_first_command', 'create_to_first_command_ms'], resume: ['lifecycle_waterfall', 'resume_ms'] };
const SINCE = '2026-12-07';

const response = await fetch(FEED);
if (!response.ok) throw new Error(`${FEED} answers ${response.status}`);
const body = Buffer.from(await response.arrayBuffer());
const { published_at, step_results: steps } = JSON.parse(body);
const weeks = ([journey, field]) => Object.fromEntries(['all', 'eu1', 'us1'].map((region) => {
  const series = steps.series.filter((s) => s.journey === journey && s.field === field && s.image === 'base' && s.runtime === 'firecracker' && s.region === region);
  if (series.length !== 1) throw new Error(`${series.length} series for ${journey} ${field} ${region}`);
  return [region, series[0].weeks.filter(([from]) => from >= SINCE).map((row) => Object.fromEntries(steps.columns.map((name, i) => [name, row[i]])))];
}));
// The days of each week on which the feed has a row for any of these operations.
const operations = Object.values(OPERATIONS);
const dayRows = steps.series.filter((s) => s.image === 'base' && s.runtime === 'firecracker' && s.region === 'all' && operations.some(([journey, field]) => s.journey === journey && s.field === field)).flatMap((s) => s.days.map(([day]) => day));
const monday = (day) => { const d = new Date(day); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); return d.toISOString().slice(0, 10); };
const days = {};
for (const day of [...new Set(dayRows)].sort()) if (monday(day) >= SINCE) (days[monday(day)] ??= []).push(day);
const out = {
  feed: FEED, published_at, feed_sha256: createHash('sha256').update(body).digest('hex'), rows_to: steps.to,
  image: 'base', runtime: 'firecracker', basis: steps.basis, days,
  ...Object.fromEntries(Object.entries(OPERATIONS).map(([name, operation]) => [name, weeks(operation)])),
};
writeFileSync(new URL('../public/benchmarks/sandbox/weeks.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
console.log(`weeks.json: feed of ${published_at}, rows to ${steps.to}`);
