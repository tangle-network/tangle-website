// Pull the lifecycle steps into src/data/benchmarks/lifecycle.json from `step_results` in the public benchmark file,
// https://facts.tangle.tools/sandbox.json (agent-container tests/harness/src/dashboard/step-results.ts).
//
// The file has each step's result by UTC day and by week from Monday, and no single runs. Counts add up over days, medians
// do not. So the page counts stops and resumes over the newest days with runs, and takes the times from the newest week.
// Create is left out: these rows do not say whether a sandbox was ready or began from nothing. Deleting the snapshot and
// the source sandbox is left out too, and the page names the steps it shows.
// SANDBOX_FACTS_FILE=<path> reads a downloaded copy.
import { readFileSync, writeFileSync } from 'node:fs';

const FACTS_URL = 'https://facts.tangle.tools/sandbox.json';
const OUT = new URL('../src/data/benchmarks/lifecycle.json', import.meta.url);
const COUNTED_DAYS = 5;
const STEPS = [['Snapshot', 'snapshot_create_ms'], ['Stop', 'stop_ms'], ['Resume', 'resume_ms'], ['Restore', 'restore_ms'], ['Branch', 'branch_ms'], ['Delete child', 'delete_child_ms']];
const IMAGES = { base: 'Lifecycle, base image', desktop: 'Lifecycle, desktop image' };

const facts = process.env.SANDBOX_FACTS_FILE
  ? JSON.parse(readFileSync(process.env.SANDBOX_FACTS_FILE, 'utf8'))
  : await fetch(FACTS_URL).then((res) => { if (!res.ok) throw new Error(`${FACTS_URL}: ${res.status}`); return res.json(); });
const { columns, series } = facts.step_results;
const named = (row) => Object.fromEntries(columns.map((name, i) => [name, row[i]]));
const rowsOf = (image, field, period) => {
  const found = series.filter((s) => s.journey === 'lifecycle_waterfall' && s.field === field && s.image === image && s.runtime === 'firecracker' && s.region === 'all');
  if (found.length !== 1) throw new Error(`${FACTS_URL}: ${found.length} series for ${image} ${field}`);
  return found[0][period].map(named);
};

const images = Object.keys(IMAGES);
const days = [...new Set(images.flatMap((image) => rowsOf(image, 'stop_ms', 'days').map((r) => r.from)))].sort().slice(-COUNTED_DAYS);
const week = images.flatMap((image) => rowsOf(image, 'stop_ms', 'weeks').map((r) => r.from)).sort().at(-1);

const panels = images.map((image) => {
  const counted = (field) => rowsOf(image, field, 'days').filter((r) => days.includes(r.from));
  const sum = (rows, name) => rows.reduce((total, r) => total + r[name], 0);
  const stop = counted('stop_ms'), resume = counted('resume_ms');
  const rows = STEPS.map(([label, field]) => {
    const r = rowsOf(image, field, 'weeks').find((w) => w.from === week);
    if (!r || r.n < 20) throw new Error(`${FACTS_URL}: ${r?.n ?? 0} timings of ${label} on the ${image} image in the week of ${week}`);
    return { label, n: r.n, p50: r.p50_ms, p50_band: null, p95: r.p95_ms, p95_band: null, max: r.max_ms, attempts: r.attempts, failed: r.failed_at };
  });
  return { title: IMAGES[image], rows, counted: { runs: sum(stop, 'attempts'), stopped: sum(stop, 'n'), resumed: sum(resume, 'n') } };
});

const out = {
  source: FACTS_URL, published_at: facts.published_at, runtime: 'firecracker',
  counted: { first: days[0], to: days.at(-1) },
  timed: { first: days.find((day) => day >= week), to: days.at(-1) },
  panels,
};
writeFileSync(OUT, `${JSON.stringify(out, null, 1)}\n`);
console.log(`lifecycle: ${panels.map((p) => `${p.title} ${p.counted.stopped} stopped and ${p.counted.resumed} resumed of ${p.counted.runs}`).join(', ')}, ${days[0]} to ${days.at(-1)}; times from the week of ${week}`);
