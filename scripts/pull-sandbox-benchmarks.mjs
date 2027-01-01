// Pull the sandbox benchmarks into src/data/benchmarks/sandbox.json from the production facts feed,
// https://facts.tangle.tools/sandbox.json (agent-container tools/sandbox-facts).
//
// Every number comes from the feed's raw records over the last 7 days: production, on the runtime a customer's create gets
// by default, not skipped, and marked CLEAN. The feed marks a record DISTURBED when something other than the product could
// have moved it (a release job or a version change in production, a lagging customer guard, the test client's own stall)
// and UNVERIFIED when it could not verify the release state; both are left out, and the page prints how many of each and
// why, from each record's own tags. Failed attempts that recorded a time stay in, but a failed fork, create by size or
// first call can hold a time that is not the step's (`timeOf` in benchmark-steps.mjs). A CLEAN record can carry labels that
// keep it in the numbers (`LABELS`): other creates shared the region; the region's load was not read; the test client
// paused without taking a material share of the timed call. Each chart counts its labelled samples
// and the page says how many. A new chart is one entry in `panels`; the page draws whatever is here. The headline's new
// sandbox pools the By region create rows.
//
// Under 20 samples a nearest-rank p95 is the slowest sample, so a row or day carries `p95: null` there and the page prints
// its `max`, which every row carries; `p99` is carried from 100 samples (the convention ComputeSDK's board uses).
// SANDBOX_FACTS_FILE=<path> reads a downloaded copy of the feed instead of fetching it.
// SANDBOX_WINDOW_END=<ISO time> ends the window at the newest record at or before that time instead of the newest record,
// so a published snapshot can be pulled again from a later feed.
// SANDBOX_OUT=<path> writes the snapshot there instead of over the committed one, which stays the previous pull.
import { createHash } from 'node:crypto';
import { history } from './benchmark-history.mjs';
import { failedHere, stepResult, stopFault, timeOf } from './benchmark-steps.mjs';
import { KINDS, fromCreate as beginsAtCreate, startKind, startLabel } from '../src/data/benchmarks/starts.mjs';
import { readFileSync, writeFileSync } from 'node:fs';

const FACTS_URL = 'https://facts.tangle.tools/sandbox.json';
const OUT = new URL('../src/data/benchmarks/sandbox.json', import.meta.url);
const WRITE = process.env.SANDBOX_OUT || OUT;
const WINDOW_MS = 7 * 864e5;
// A create that names no runtime gets a Firecracker microVM first (agent-container #27540, 17 Dec 2026), so the page counts
// Firecracker rows; until then it counted Docker rows.
const RUNTIME = 'firecracker';
const END = process.env.SANDBOX_WINDOW_END;
if (END !== undefined && Number.isNaN(Date.parse(END))) throw new Error(`SANDBOX_WINDOW_END=${END} is not a time`);
const end = END && new Date(END).toISOString();

const bytes = process.env.SANDBOX_FACTS_FILE
  ? readFileSync(process.env.SANDBOX_FACTS_FILE)
  : await fetch(FACTS_URL).then(async (res) => { if (!res.ok) throw new Error(`${FACTS_URL}: ${res.status}`); return Buffer.from(await res.arrayBuffer()); });

// The feed outgrew one JavaScript string (540 MB on 3 Dec 2026), so it is parsed a member at a time: the top-level fields
// this script reads, and the daily matrix one run at a time. `members` returns [key, from, to] byte ranges of the direct
// members of the object or array at `at`; JSON's structural bytes are ASCII, which never occur inside a UTF-8 sequence.
const blank = (from, to) => { for (let i = from; i < to; i += 1) if (![0x20, 0x09, 0x0a, 0x0d].includes(bytes[i])) return false; return true; };
const members = (at) => {
  while (bytes[at] !== 0x7b && bytes[at] !== 0x5b) at += 1;
  const out = [];
  let depth = 0, inString = false, escaped = false, key = null, from = at + 1;
  for (let i = at; i < bytes.length; i += 1) {
    const c = bytes[i];
    if (inString) { if (escaped) escaped = false; else if (c === 0x5c) escaped = true; else if (c === 0x22) inString = false; }
    else if (c === 0x22) inString = true;
    else if (c === 0x7b || c === 0x5b) depth += 1;
    else if (c === 0x7d || c === 0x5d) { if ((depth -= 1) === 0) { if (!blank(from, i)) out.push([key, from, i]); return out; } }
    else if (depth === 1 && c === 0x3a) { key = JSON.parse(bytes.toString('utf8', from, i)); from = i + 1; }
    else if (depth === 1 && c === 0x2c) { out.push([key, from, i]); from = i + 1; }
  }
  throw new Error(`${FACTS_URL}: truncated JSON`);
};
const value = ([, from, to]) => JSON.parse(bytes.toString('utf8', from, to));
const field = (list, name) => list.find(([key]) => key === name) ?? (() => { throw new Error(`${FACTS_URL}: no ${name}`); })();
const top = members(0);
const facts = Object.fromEntries(['published_at', 'rate_card', 'lanes'].map((name) => [name, value(field(top, name))]));

// The feed can list one artifact's records under two runs (the workflow's run and the lane's own upload), so a record
// identical in every field counts once. Docker rows are kept apart for peak memory alone (see `memory` below).
// The records left out on this runtime are kept as one measurement each, so the page can say how many it left out. A
// measurement is one execution of one scenario: its run, scenario, iteration and execution start (`sample.start:`), the
// identity the harness settles samples by (agent-container tests/harness/src/dashboard/sample-settlement.ts). A leg that
// reports while it runs lists each finished sample again as a checkpoint copy ("measurement incomplete; final rollout
// evidence pending") with its own, later timestamp, so the record's timestamp would count one measurement twice: on 17 Dec
// 2026, 277 of the 466 left-out Firecracker rows of 10-17 Dec were such copies, 266 of them of measurements kept CLEAN. A
// measurement listed more than once counts by its final copy: a checkpoint copy stands only until a final one is listed,
// and a DISTURBED verdict outranks UNVERIFIED.
// A burst whose one failure is the test client's own event-loop or garbage-collector hold (`error_code: CLIENT_HELD`,
// `error_phase: client`, set by agent-container tests/harness/scenarios/create-burst.ts only when no production check
// failed first) timed the client. The harness marks such a row DISTURBED (tests/harness/src/benchmark-disturbance.ts,
// `clientHeld`); an older harness marked it CLEAN (16 Dec 2026, 04:24-04:30Z, 3 Firecracker bursts). The page leaves those
// out by the same rule and counts them apart as CLIENT_HELD, so the left-out line says the feed marked them clean.
const seen = new Set();
const startOf = (r) => r.tags?.find((t) => t.startsWith('sample.start:'))?.slice('sample.start:'.length) ?? r.timestamp;
const endOf = (r) => r.tags?.find((t) => t.startsWith('sample.end:'))?.slice('sample.end:'.length) ?? r.timestamp;
const measurement = (r) => createHash('sha1').update([r.run_id, r.scenario_id, r.iteration, startOf(r)].join('\u0000')).digest('hex');
const CHECKPOINT = 'sample.reason:measurement incomplete; final rollout evidence pending';
const HELD = 'sample:CLIENT_HELD';
const clientHeld = (r) => r.error_code === 'CLIENT_HELD' && r.error_phase === 'client';
const finality = (tags) => (tags.includes(CHECKPOINT) ? 0 : 2) + (tags.includes('sample:DISTURBED') || tags.includes(HELD) ? 1 : 0);
const leftOut = new Map();
const both = [];
const held = [];
for (const run of members(field(members(field(top, 'daily_matrix')[1]), 'runs')[1])) {
  for (const r of value(run).records) {
    if (r.target !== 'production' || r.skipped || (end && r.timestamp > end)) continue;
    const marked = r.tags?.includes('sample:CLEAN');
    if (marked && !clientHeld(r)) {
      const key = JSON.stringify(r);
      if (!seen.has(key)) { seen.add(key); both.push(r); }
    } else if (r.host_agent_runtime_backend === RUNTIME) {
      const own = r.tags?.filter((t) => t.startsWith('sample')) ?? [];
      const key = measurement(r), copy = { journey: r.journey, sandbox_profile: r.sandbox_profile, benchmark_preset: r.benchmark_preset, start_kind: r.start_kind, timestamp: r.timestamp, tags: marked ? [...own.filter((t) => t !== 'sample:CLEAN'), HELD] : own };
      const had = leftOut.get(key);
      if (!had || finality(copy.tags) > finality(had.tags)) leftOut.set(key, copy);
      const whole = marked && JSON.stringify(r);
      if (whole && !seen.has(whole)) { seen.add(whole); held.push(r); }
    }
  }
}
const clean = both.filter((r) => r.host_agent_runtime_backend === RUNTIME);
const to = clean.map((r) => r.timestamp).sort().at(-1);
const from = new Date(Date.parse(to) - WINDOW_MS).toISOString();
const recent = clean.filter((r) => r.timestamp >= from);
const kept = new Set(recent.map(measurement));
const unclean = [...leftOut].filter(([key, r]) => !kept.has(key) && r.timestamp >= from && r.timestamp <= to).map(([, r]) => r);
// Why each left-out measurement was left out, from its own tags (agent-container tests/harness/src/benchmark-disturbance.ts
// and dashboard/sample-settlement.ts). A DISTURBED measurement counts under the first cause its tags carry, in the order
// the harness gives its reason: a release job's or a native observation's window (`sample.roll:`, the job's when there are
// both), a lagging customer guard, the test client's own event loop or garbage-collector stall (`sample.client_stall:`, or
// a burst's CLIENT_HELD reason), then the leg's fleet verdict (`sample.fleet:contended`), which only a feed settled under
// agent-container #27803's rule moved out of CLEAN; the harness puts it back on the feed's next merge. An UNVERIFIED
// measurement names the harness's reason: a checkpoint copy whose run stopped before the check, a sample whose own start
// and end were not recorded, one without a release-state reading both before and after it, or a reading that failed.
const rollsOf = (tags) => tags.filter((t) => t.startsWith('sample.roll:')).map((t) => JSON.parse(t.slice('sample.roll:'.length)));
const reasonOf = (tags, prefix) => tags.some((t) => t.startsWith(`sample.reason:${prefix}`));
const CAUSES = {
  DISTURBED: [
    // A roll without a source predates native observations: it is a deploy or release workflow's job.
    ['release', 'taken while a release job ran', (tags) => rollsOf(tags).some((roll) => roll.source === 'release-job' || !roll.source)],
    ['change', 'taken while a production service or host changed', (tags) => rollsOf(tags).length > 0],
    ['guard', 'taken while the customer-impact monitor lagged', (tags) => reasonOf(tags, 'customer guard sampler lagged')],
    ['client', 'taken while the test client itself stalled', (tags) => tags.some((t) => t.startsWith('sample.client_stall:')) || reasonOf(tags, 'benchmark client held')],
    ['fleet', 'taken while other creates ran in the same region', (tags) => tags.includes('sample.fleet:contended')],
  ],
  UNVERIFIED: [
    ['unfinished', 'the test run stopped before its release state was checked', (tags) => tags.includes(CHECKPOINT)],
    ['unwindowed', 'the sample’s own start and end were not recorded', (tags) => reasonOf(tags, 'sample execution window unavailable')],
    ['unbracketed', 'no release-state reading was taken both before and after it', (tags) => reasonOf(tags, 'sample lacks bracketing native release observations')],
    ['unread', 'the release state could not be read', () => true],
  ],
  CLIENT_HELD: [['held', 'the feed marked it CLEAN although the test client itself stalled', () => true]],
};
const SAMPLE_WHY = { 'sample:UNVERIFIED': 'release state not verified', 'sample:DISTURBED': 'disturbed while it ran', [HELD]: 'the test client itself stalled' };
const reasons = Object.entries(Object.groupBy(unclean, (r) => r.tags.find((t) => SAMPLE_WHY[t]) ?? r.tags.find((t) => t.startsWith('sample:')) ?? 'untagged'))
  .map(([tag, rows]) => {
    const state = tag.replace(/^sample:/, ''), causes = CAUSES[state] ?? [];
    const byCause = Object.groupBy(rows, (r) => causes.find(([, , test]) => test(r.tags))?.[0] ?? 'other');
    const other = byCause.other ?? [];
    if (other.length) console.warn(`${other.length} ${state} measurements name no cause the page knows: ${[...new Set(other.flatMap((r) => r.tags.filter((t) => t.startsWith('sample.reason:')).map((t) => t.slice(14, 90))))].join(' | ')}`);
    return {
      tag: state, why: SAMPLE_WHY[tag] ?? 'not marked CLEAN', n: rows.length,
      causes: [...causes, ['other', 'for a reason the page does not name']].filter(([cause]) => byCause[cause]).map(([cause, why]) => ({ cause, why, n: byCause[cause].length })).sort((a, b) => b.n - a.n),
    };
  })
  .sort((a, b) => b.n - a.n);
// A full suite run's records share its root id (`full-<time>-<hex>`) and add `-<attempt>`.
const suiteRuns = new Set(recent.map((r) => r.full_scorecard_id?.replace(/-\d+$/, '') ?? r.run_id)).size;
const cells = [...new Set(recent.map((r) => r.cell).filter(Boolean))].sort();
// How many of a row's samples each cell holds, so the page can name a row measured in one cell alone.
const cellsOf = (records, field) => Object.fromEntries(cells.map((c) => [c, records.filter((r) => r.cell === c && timeOf(r, field) > 0).length]).filter(([, n]) => n));

// Nearest rank, as the feed computes it, with the distribution-free 95% interval from the binomial ranks.
const pick = (sorted, rank) => sorted[Math.min(sorted.length - 1, Math.max(0, rank))];
const quantile = (sorted, q) => {
  const n = sorted.length, half = 1.96 * Math.sqrt(n * q * (1 - q));
  return { value: pick(sorted, Math.ceil(q * n) - 1), band: [pick(sorted, Math.floor(n * q - half) - 1), pick(sorted, Math.ceil(n * q + half))] };
};
const stats = (values) => {
  const sorted = values.filter((v) => v > 0).map(Math.round).sort((a, b) => a - b);
  if (sorted.length < 3) return null;
  const n = sorted.length, p50 = quantile(sorted, 0.5), p95 = n >= 20 ? quantile(sorted, 0.95) : null;
  return { n, p50: p50.value, p50_band: p50.band, p95: p95?.value ?? null, p95_band: p95?.band ?? null, ...(n >= 100 ? { p99: quantile(sorted, 0.99).value } : {}), max: sorted.at(-1) };
};
// The labels a CLEAN sample carries and keeps its place in the numbers with (agent-container
// tests/harness/src/dashboard/sample-settlement.ts and benchmark-disturbance.ts): its leg read more other creates in
// flight in the region than the quiet bound (`sample.fleet:contended`); the gauge counts every create the cell runs
// (customers', ready-lease refills, sibling benchmark legs) and attributes none of them; its leg's fleet load was not read
// (`sample.fleet:unverified`); the test client held 250 ms or more outside every timed call, under 250 ms or a tenth of
// the call, or on a row that failed anyway (`sample.client_hold:`). A row, chart and the window count each; a count of 0
// is left out, so a feed that carries no label prints none.
const LABELS = [
  ['contended', (tags) => tags.includes('sample.fleet:contended')],
  ['fleet_unread', (tags) => tags.includes('sample.fleet:unverified')],
  ['client_hold', (tags) => tags.some((t) => t.startsWith('sample.client_hold:'))],
];
const labelsOf = (records) => {
  const counts = LABELS.map(([name, test]) => [name, records.filter((r) => test(r.tags ?? [])).length]).filter(([, n]) => n);
  return counts.length ? { of: records.length, ...Object.fromEntries(counts) } : null;
};
const withLabels = (records) => { const labels = labelsOf(records); return labels ? { labels } : {}; };
// The records behind each drawn row or trend line, so a chart counts its labelled samples once across its rows.
const drawn = new WeakMap();
const chartLabels = (parts) => withLabels([...new Set(parts.flatMap((p) => drawn.get(p) ?? []))]);
// A row's `failed` counts its own step; `not_reached` counts runs that failed at an earlier one. A chart's `runs` counts
// the whole test runs behind it once: how many failed any check, and how many of those failed at a step it draws.
const attempted = new WeakMap();
const chartRuns = (rows) => {
  const all = new Map();
  for (const { records, field } of rows.map((r) => attempted.get(r)).filter(Boolean)) {
    for (const r of records) all.set(r, all.get(r) || failedHere(r, field));
  }
  const failed = [...all].filter(([r]) => !r.pass);
  return failed.length ? { runs: { attempts: all.size, failed: failed.length, shown: failed.filter(([, here]) => here).length } } : {};
};
const row = (label, records, field, extra = {}) => {
  const s = stats(records.map((r) => timeOf(r, field)));
  if (!s) return null;
  const sampled = records.filter((r) => timeOf(r, field) > 0);
  const before = records.filter((r) => stepResult(r, field) === 'before').length;
  const out = { label, ...s, attempts: records.length, failed: records.filter((r) => failedHere(r, field)).length, ...(before ? { not_reached: before } : {}), cells: cellsOf(records, field), ...extra, ...withLabels(sampled) };
  drawn.set(out, sampled);
  attempted.set(out, { records, field });
  return out;
};
const present = (rows) => rows.filter(Boolean);
const journey = (name, where = () => true) => recent.filter((r) => r.journey === name && where(r));
// A time that begins at the create call has two rows, one for each way a sandbox starts (src/data/benchmarks/starts.mjs).
const ofKind = (records, kind) => records.filter((r) => startKind(r) === kind);
const timed = (label, records, field) => (records.length && beginsAtCreate(records[0].journey, field)
  ? present(KINDS.map((kind) => row(startLabel(label, kind), ofKind(records, kind), field, { of: label, start: kind })))
  : present([row(label, records, field)]));
const steps = (records, fields) => fields.flatMap(([label, field]) => timed(label, records, field));

const AGENTS = {
  codex: ['Codex', '/images/harness/codex.svg'], prime: ['Prime Agent', '/images/harness/prime-agent.svg'], 'claude-code': ['Claude Code', '/images/harness/claude-code.svg'],
  pi: ['Pi', '/images/harness/pi.svg'], 'factory-droids': ['Factory Droid'], opencode: ['OpenCode', '/images/harness/opencode.svg'], 'kimi-code': ['Kimi Code', '/images/harness/kimi-code.svg'],
  hermes: ['Hermes', '/images/harness/hermes.svg'], acp: ['Hermes over ACP'], openclaw: ['OpenClaw', '/images/harness/openclaw.svg'],
  exo: ['Exo', '/images/harness/exo.svg'], nanocode: ['Nanocode', '/images/harness/nanocode.svg'], grok: ['Grok'],
};
const byAgent = (records, field) => present(Object.entries(AGENTS).map(([id, [label, logo]]) => row(label, records.filter((r) => r.backend_type === id), field, logo ? { logo } : {}))).sort((a, b) => a.p50 - b.p50);

const LIFECYCLE = [['Create', 'create_ms'], ['Snapshot', 'snapshot_create_ms'], ['Stop', 'stop_ms'], ['Resume', 'resume_ms'], ['Restore', 'restore_ms'], ['Branch', 'branch_ms'], ['Delete child', 'delete_child_ms'], ['Delete snapshot', 'snapshot_delete_ms'], ['Delete', 'delete_ms']];
const lifecycle = (profile) => journey('lifecycle_waterfall', (r) => r.sandbox_profile === profile);
// Why a lifecycle chart's runs failed: how many hit the stop fault, how many of those then resumed, and the first step
// that failed in each of the others.
const lifecycleFailures = (profile) => {
  const failed = lifecycle(profile).filter((r) => !r.pass);
  if (!failed.length) return {};
  const fault = failed.filter(stopFault);
  const others = Object.groupBy(failed.filter((r) => !stopFault(r)), (r) => LIFECYCLE.find(([, field]) => failedHere(r, field))?.[0] ?? 'Another check');
  return { stop_fault: { n: fault.length, resumed: fault.filter((r) => r.resume_ms > 0).length },
    other_failures: Object.entries(others).map(([step, rows]) => ({ step, n: rows.length })).sort((a, b) => b.n - a.n) };
};
const replies = journey('sandbox_run_stream');
const firstText = replies.filter((r) => r.benchmark_preset === 'first-text');
const firstCommand = journey('create_first_command');
const fanout = journey('branch_fanout');
const created = journey('sandbox_create');
// A region row needs 10 samples; under that one slow sample decides the comparison. A thinner row is not drawn, and the
// page names it with its count and median.
const REGION_MIN = 10;
const REGION = [['Create', 'sandbox_create', 'provision_ms'], ['First command', 'create_first_command', 'create_to_first_command_ms'], ['Fork', 'snapshot_fork', 'provision_ms'], ['First reply', 'sandbox_run_stream', 'create_to_first_text_ms']];
const regionRows = REGION
  .flatMap(([label, name, field]) => cells.flatMap((cell) => timed(`${label}, ${cell}`, journey(name, (r) => r.cell === cell), field)));
const firstCall = (label, path, where = () => true) => row(label, journey('first_call', (r) => r.scenario_id?.startsWith(`first-call.${path}.`) && where(r)), 'first_call_ms');
// The startup-script path was timed from before the test swept its stale scripts and registered this one, through the
// create, to the script's result, until agent-container 2f493abb (committed 17 Dec 2026 12:20:08Z, merged in #27803 at
// 12:27:14Z). From then it is timed from the create POST, and the record files registration apart:
// startup_script_register_ms and startup_script_ready_ms. A script that wrote no result files neither column, so a row
// without them is placed by time: before that commit it was timed from registration; after it the page cannot tell where
// its timer started, and counts it as `unplaced` in the note.
const STARTUP_FROM_CREATE = '2026-12-17T12:20:08.000Z';
const fromCreate = (r) => r.startup_script_register_ms > 0 || r.startup_script_ready_ms > 0;
const startup = {
  rows: present([
    ...KINDS.map((kind) => firstCall(startLabel('Startup script, from registration', kind), 'startup', (r) => startKind(r) === kind && !fromCreate(r) && r.timestamp < STARTUP_FROM_CREATE)),
    ...KINDS.map((kind) => firstCall(startLabel('Startup script, from create', kind), 'startup', (r) => startKind(r) === kind && fromCreate(r))),
  ]),
  unplaced: journey('first_call', (r) => r.scenario_id?.startsWith('first-call.startup.') && !fromCreate(r) && r.timestamp >= STARTUP_FROM_CREATE).length,
};
// The row's label fits the chart's label column at 1440 px; the page's note says it holds the prompt's way in and the
// first text's way out.
const OUTSIDE_SANDBOX = 'Outside the sandbox';
const size = (name) => timed(name[0].toUpperCase() + name.slice(1), journey(`compute.size.${name}`), 'operation_ms');
// Many at once counts every create-burst record in the window, one burst of each size per record: a burst's value is the
// median, over its 10 or 25 creates, of the time to that sandbox's first command result, so n counts bursts. Its span and
// `busiest_run` run from a burst's start to its end (`sample.start:`, `sample.end:`). One run can take its bursts back to
// back (on 16 Dec 2026, 10 of the window's 12 in 8 minutes), so `busiest_run` names how many came from the run that took
// the most, and when. `client_held` names the bursts left out as CLIENT_HELD: how many, the longest hold their records
// name, and the highest p90 within one burst with them counted, so the page can say what leaving them out changed.
const burstRecords = journey('create_burst');
const heldBursts = held.filter((r) => r.journey === 'create_burst' && r.timestamp >= from && r.timestamp <= to);
// create-burst.ts writes the hold into the failed check ("loop max 3542 ms (p99 772), gc max 0 ms (total 0)"); a newer
// record also carries it in client_loop_max_ms and client_gc_max_ms.
const holdOf = (r) => Math.max(0, r.client_loop_max_ms ?? 0, r.client_gc_max_ms ?? 0, ...[...String(r.error ?? '').matchAll(/(?:loop|gc) max (\d+) ms/g)].map((m) => Number(m[1])));
// A burst has a start kind only when all its creates started the same way; a mixed one is 'unknown' and is not drawn.
const bursts = [10, 25].flatMap((k) => KINDS.flatMap((kind) => {
  const ownBursts = ofKind(burstRecords, kind);
  const r = row(startLabel(`${k} at once`, kind), ownBursts, `burst_n${k}_p50_ms`, { of: `${k} at once`, start: kind });
  if (!r) return [];
  const sized = (b) => b[`burst_n${k}_p50_ms`] > 0, p90 = (b) => b[`burst_n${k}_p90_ms`] ?? 0;
  const measured = ownBursts.filter(sized), dropped = ofKind(heldBursts, kind).filter(sized);
  const ok = measured.reduce((s, b) => s + (b[`burst_n${k}_ok`] ?? 0), 0), p90Max = Math.round(Math.max(...measured.map(p90)));
  const busiest = Object.values(Object.groupBy(measured, (b) => b.run_id)).sort((a, b) => b.length - a.length)[0];
  const busiestRun = { n: busiest.length, from: busiest.map(startOf).sort()[0], to: busiest.map(endOf).sort().at(-1) };
  const clientHeldBursts = dropped.length
    ? { client_held: { n: dropped.length, hold_max_ms: Math.max(...dropped.map(holdOf)), p90_max: Math.round(Math.max(...[...measured, ...dropped].map(p90))) } }
    : {};
  return [{ ...r, burst: { size: k, ok, asked: k * measured.length, p90_max: p90Max, from: measured.map(startOf).sort()[0], to: measured.map(endOf).sort().at(-1), busiest_run: busiestRun, ...clientHeldBursts } }];
}));
// The feed's create-burst lane counts its newest run's bursts by the same fleet labels (agent-container
// tests/harness/src/dashboard/facts.ts, `fleet_contended_runs` and `fleet_unverified_runs`, absent when 0). When that run
// lies inside this window, the window's labelled bursts from it must number the same, or the page would label bursts by a
// rule the feed no longer uses.
const burstLane = facts.lanes?.['create-burst'];
const laneRoot = burstLane?.run?.id;
if (laneRoot && burstLane.run.started_at >= from && burstLane.run.recorded_at <= to) {
  const fromLane = [...burstRecords, ...heldBursts].filter((b) => (b.full_scorecard_id?.replace(/-\d+$/, '') ?? b.run_id) === laneRoot || b.run_id === laneRoot);
  for (const lane of (burstLane.burst ?? []).filter((b) => b.runtime_backend === RUNTIME)) {
    const sized = fromLane.filter((b) => Number.isFinite(b[`burst_n${lane.size}_ok`]));
    for (const [name, tag] of [['fleet_contended_runs', 'sample.fleet:contended'], ['fleet_unverified_runs', 'sample.fleet:unverified']]) {
      const counted = sized.filter((b) => b.tags?.includes(tag)).length;
      if (counted !== (lane[name] ?? 0)) throw new Error(`${FACTS_URL}: the create-burst lane's run ${laneRoot} has ${name} ${lane[name] ?? 0} for ${lane.size} at once, but its records here carry ${tag} on ${counted}`);
    }
  }
}
const hundred = KINDS.flatMap((kind) => {
  const s = stats(ofKind(recent, kind).map((r) => r.burst_matched_n100_p50_ms));
  return s ? [{ label: startLabel('100 at once', kind), of: '100 at once', start: kind, ...s, attempts: s.n, failed: 0 }] : [];
});
// The create stages the feed records on these creates. A stage with under 3 nonzero samples is not drawn; the page names
// it with how many creates recorded it.
const CREATE_STAGES = [['Pick a host', 'host_select_ms'], ['Sign the token', 'mint_wait_ms'], ['Worker checks', 'worker_preflight_ms'], ['Host starts it', 'host_create_route_ms'], ['Orchestrator', 'orchestrator_ms']];
const unsplit = CREATE_STAGES.filter(([label, field]) => !timed(label, created, field).length)
  .map(([label, field]) => ({ label, recorded: created.filter((r) => r[field] > 0).length, zero: created.filter((r) => r[field] === 0).length, of: created.length }));

const panels = [
  { title: 'Lifecycle, base image', rows: steps(lifecycle('plain'), LIFECYCLE), ...lifecycleFailures('plain') },
  { title: 'Lifecycle, desktop image', rows: steps(lifecycle('desktop'), LIFECYCLE), ...lifecycleFailures('desktop') },
  { title: 'By region', rows: regionRows.filter((r) => r.n >= REGION_MIN), thin: regionRows.filter((r) => r.n < REGION_MIN).map(({ label, n, p50 }) => ({ label, n, p50 })) },
  ...KINDS.map((kind) => ({ title: startLabel('First reply, from create', kind), start: kind, rows: byAgent(ofKind(firstText, kind), 'create_to_first_text_ms') })),
  // first_token_ms is the client's first text, counted from the prompt: the sandbox's own first-text stamp plus the
  // transit to the client (agent-container tests/harness/src/first-text-phases.ts).
  { title: 'First reply, sandbox running', rows: byAgent(replies, 'first_token_ms') },
  // In the order a turn happens. The sandbox stamps the turn_* phases on one clock, from the moment it receives the turn;
  // first_token_ms is the client's own clock, from sending the prompt. first_text_transit_ms is their difference
  // (agent-container tests/harness/src/first-text-phases.ts): the client's wait no sandbox phase holds, the prompt's way in
  // through the API, orchestrator and host plus the first text's way back out.
  { title: 'Inside an agent turn', rows: steps(replies, [
    ['Open the stream', 'sse_connect_ms'], ['Start the run', 'turn_agent_run_start_ms'], ['Spawn the agent', 'turn_harness_spawn_ms'],
    ['Agent ready', 'turn_harness_ready_ms'], ['First model request', 'turn_first_model_request_ms'], ['First model byte', 'turn_first_upstream_byte_ms'],
    ['First text, in the sandbox', 'turn_first_text_ms'], ['First text, at your client', 'first_token_ms'], [OUTSIDE_SANDBOX, 'first_text_transit_ms'],
    ['Task complete', 'task_complete_ms'],
  ]) },
  { title: 'Inside create', rows: steps(created, [...CREATE_STAGES, ['Ready', 'provision_ms']]), unsplit },
  // agent-container tests/harness/scenarios/first-call.ts: each path's first authenticated Router call, GET /v1/key with
  // the sandbox's own key; no model runs. Direct, Exec and Terminal are timed from a running sandbox. The startup script's
  // timer start depends on the harness that ran it (`startup` below), and the row's label says which.
  { title: 'First authenticated Router call (GET /v1/key)', rows: present([firstCall('Direct', 'direct'), firstCall('Exec', 'exec'), firstCall('Terminal', 'terminal'), ...startup.rows]), ...(startup.unplaced ? { unplaced: startup.unplaced } : {}) },
  { title: 'Snapshots and checkpoints', rows: present([row('Snapshot', journey('snapshot_fork'), 'snapshot_create_ms'), row('Fork a snapshot', journey('snapshot_fork'), 'provision_ms'), row('Checkpoint', journey('checkpoint_fork'), 'checkpoint_create_ms'), row('Fork a checkpoint', journey('checkpoint_fork'), 'provision_ms')]) },
  // first_exec_rtt_ms is a PING on the exec's HTTP/2 session: the client's network distance to the host
  // (agent-container tests/harness/scenarios/create-first-command.ts).
  { title: 'First command', rows: steps(firstCommand, [['Create', 'create_ms'], ['Run it', 'first_exec_ms'], ['Both', 'create_to_first_command_ms'], ['Round trip, client to host', 'first_exec_rtt_ms']]) },
  { title: 'Create by size', rows: ['nano', 'small', 'medium', 'large'].flatMap(size) },
  { title: 'Branching', rows: present([1, 4, 16].flatMap((k) => row(`${k} ${k === 1 ? 'child' : 'children'}`, fanout, `branch_n${k}_first_command_ms`))) },
  { title: 'Many at once', rows: [...bursts, ...hundred] },
].filter((p) => p.rows.length).map((p) => ({ ...p, ...chartRuns(p.rows), ...chartLabels(p.rows) }));

// The client's network distance to each cell, from the same PING, so the method note can name it.
const rtt = cells.flatMap((cell) => {
  const values = firstCommand.filter((r) => r.cell === cell && r.first_exec_rtt_ms > 0).map((r) => Math.round(r.first_exec_rtt_ms)).sort((a, b) => a - b);
  return values.length ? [{ cell, n: values.length, p50: pick(values, Math.ceil(values.length / 2) - 1), max: values.at(-1) }] : [];
});

const PASS_LABELS = { 'lifecycle-waterfall': 'Lifecycle', 'first-call': 'First Router call', 'snapshot-fork': 'Snapshot forks', quality: 'Compute checks', 'first-text': 'First reply', 'branch-fanout': 'Branching', 'staging-benchmark': 'Full suite', 'create-matrix': 'Create matrix' };
const wilson = (k, n) => {
  const z = 1.96, p = k / n, d = 1 + z ** 2 / n, c = (p + z ** 2 / (2 * n)) / d, h = (z * Math.sqrt((p * (1 - p)) / n + z ** 2 / (4 * n ** 2))) / d;
  return { lower: Math.max(0, c - h), upper: Math.min(1, c + h) };
};
// The facts publisher computes pass rates once (agent-container tests/harness/src/dashboard/published-pass-rates.ts), and
// the release check reads them against each suite's target; the page prints them when they count this page's runtime. On
// 17 Dec 2026 they still counted Docker rows, so the same rule (the seven days ending at the newest counted suite row, a
// run passes only on pass: true) runs here over Firecracker rows, with the floor and each suite's target from the feed.
const published = top.some(([key]) => key === 'published_pass_rates') ? value(field(top, 'published_pass_rates')) : null;
const floor = published?.target ?? 0.995;
const targets = Object.fromEntries((published?.suites ?? []).map((s) => [s.preset, s.target]));
const suiteRows = clean.filter((r) => Object.hasOwn(PASS_LABELS, r.benchmark_preset));
const suiteTo = suiteRows.map((r) => r.timestamp).sort().at(-1);
const suiteFrom = new Date(Date.parse(suiteTo) - WINDOW_MS).toISOString();
const fromFeed = published?.runtime === RUNTIME && published.suites?.length > 0;
const passed = fromFeed
  ? published.suites.map(({ label, rate, passed: k, attempts, lower, upper, target }) => ({ label, rate, passed: k, attempts, lower, upper, target: target ?? floor }))
  : Object.entries(PASS_LABELS)
      .map(([preset, label]) => {
        const records = suiteRows.filter((r) => r.benchmark_preset === preset && r.timestamp >= suiteFrom), k = records.filter((r) => r.pass === true).length;
        return records.length ? { label, rate: k / records.length, passed: k, attempts: records.length, ...wilson(k, records.length), target: targets[preset] ?? floor } : null;
      })
      .filter(Boolean)
      .sort((a, b) => b.rate - a.rate);
const suiteFirst = suiteRows.map((r) => r.timestamp).filter((t) => t >= suiteFrom).sort()[0];
const passedWindow = { ...(fromFeed ? { from: published.from, to: published.to } : { from: suiteFrom, first: suiteFirst, to: suiteTo }), target: floor, runtime: RUNTIME };

// A shortfall in an unrelated headline or the memory floor must not freeze any trend.
// A checkpoint that also has a final, kept timing is a single measurement.
const measured = new Set(clean.map(measurement));
const excluded = [...leftOut].filter(([key]) => !measured.has(key)).map(([, r]) => r);
const through = end && end < facts.published_at ? end : facts.published_at;
const trends = history({ clean, excluded, through, stats, withLabels });

const rateCard = facts.rate_card.find((r) => r.route === '/v1/pricing/sandboxes');
if (rateCard?.status !== 200) throw new Error('facts feed carries no sandbox rate card');

// Pass rates carry their own window and refresh on every pull. The weekly block (headline, panels and memory) needs
// each headline row and the empty-sandbox memory row measured in this window; when one is not, the latency block stays
// as last published, under its own window, instead of the whole pull failing: on 16 Dec 2026 one missing row (First
// command, 1 sample in 7 days) had kept the pass rates 13 days old.
// The first reply pools every agent's runs: the fastest of 13 agents' medians, each of 5 runs, is the luckiest draw, not a
// typical reply. Every reply came from the synthetic model, so no model latency is in it.
// Placement sends internal creates, this test account's among them, to each runtime's slow CPU group first and customer
// creates to the rest (agent-container slowCpuHostIds; 17 Dec 2026, us1: us1-ovh-05 took 62 of 259 internal creates and 0
// of 53 customer creates). The feed names each record's host group from agent-container #27886, so a headline number counts
// the records on the hosts a customer's create is placed on, with every host's number beside it. Until a row has 3 such
// samples it prints every host's number, marked `hosts: 'all'`.
const CUSTOMER_HOSTS = 'customer-placement';
const headlineRow = (label, records, field) => {
  const all = row(label, records, field);
  const customer = row(label, records.filter((r) => r.host_group === CUSTOMER_HOSTS), field);
  if (!all) return null;
  return customer
    ? { ...customer, hosts: CUSTOMER_HOSTS, all: { n: all.n, p50: all.p50, p95: all.p95, max: all.max } }
    : { ...all, hosts: 'all', all: null };
};
// A start with too few records of its kind has no headline number. It is left out and never holds the other numbers back.
const headlineStarts = (label, records, field) => KINDS.flatMap((kind) => {
  const r = headlineRow(startLabel(label, kind), ofKind(records, kind), field);
  return r ? [[r.label, { ...r, of: label, start: kind }]] : [];
});
const headlineRows = [
  ...headlineStarts('New sandbox', created, 'provision_ms'),
  ...headlineStarts('First command', firstCommand, 'create_to_first_command_ms'),
  ...headlineStarts('First reply, all agents', firstText, 'create_to_first_text_ms'),
  ['Resume', headlineRow('Resume', lifecycle('plain'), 'resume_ms')],
  ['Fork a snapshot', headlineRow('Fork a snapshot', journey('snapshot_fork'), 'provision_ms')],
  ['16 branches', headlineRow('16 branches', fanout, 'branch_n16_first_command_ms')],
];
// How many of the window's records ran on each host group; `unrecorded` were published before the feed named it.
const hostGroups = Object.fromEntries(Object.entries(Object.groupBy(recent, (r) => r.host_group ?? 'unrecorded')).map(([group, rows]) => [group, rows.length]));
// How many of the window's creates found a sandbox ready, how many found none, and how many records do not say.
const starts = { ready: 0, starting: 0, unknown: 0 };
for (const r of [...created, ...firstCommand, ...firstText, ...lifecycle('plain'), ...lifecycle('desktop')]) starts[startKind(r)] += 1;
const replyModels = [...new Set(firstText.map((r) => r.model).filter(Boolean))].sort();
// Peak memory, by agent and for a sandbox created with no agent (agent: false, the floor every agent bar sits on). Firecracker
// rows record no peak_memory_mb (17 Dec 2026: compute.parity.create.host-agent-fc carries none), so until they do, the memory
// chart and its floor count Docker rows in the same window and the page names Docker beside them.
const memoryRuntime = recent.some((r) => r.peak_memory_mb > 0) ? RUNTIME : 'docker';
const memoryRows = both.filter((r) => r.host_agent_runtime_backend === memoryRuntime && r.timestamp >= from);
const memoryRuns = memoryRows.filter((r) => r.journey === 'sandbox_run_stream' && r.benchmark_preset === 'first-text');
const memory = byAgent(memoryRuns, 'peak_memory_mb');
const memoryLabels = chartLabels(memory).labels;
const memoryTimes = memoryRuns.filter((r) => r.peak_memory_mb > 0).map((r) => r.timestamp).sort();
const emptyMemory = stats(memoryRows.filter((r) => r.scenario_id === `compute.parity.create.host-agent-${memoryRuntime === 'docker' ? 'dk' : 'fc'}`).map((r) => r.peak_memory_mb));
const unmeasured = [...headlineRows.filter(([, r]) => !r).map(([label]) => label), ...(emptyMemory ? [] : ['Empty sandbox memory'])];
const previous = JSON.parse(readFileSync(OUT, 'utf8'));
// Panel rows the last pull printed that this one leaves out for want of 3 samples, so a refresh says what the page lost.
const dropped = previous.panels.flatMap((p) => p.rows.filter((r) => !panels.find((q) => q.title === p.title)?.rows.some((x) => x.label === r.label)).map((r) => `${p.title}: ${r.label}`));
const latency = unmeasured.length
  ? (({ window, left_out, client, reply_models, headline, panels, memory, memory_labels, memory_empty, memory_runtime, memory_window }) => ({ window, left_out, client, reply_models, headline, panels, memory, memory_labels, memory_empty, memory_runtime, memory_window }))(previous)
  : {
      window: { from, first: recent.map((r) => r.timestamp).sort()[0], to, samples: recent.length, runs: suiteRuns, cells, runtime: RUNTIME, host_groups: hostGroups, starts, ...(end ? { end } : {}), ...withLabels(recent) },
      left_out: { measurements: kept.size + unclean.length, reasons },
      client: { rtt },
      reply_models: replyModels,
      headline: headlineRows.map(([label, r]) => ({ label, ...(r.start ? { of: r.of, start: r.start } : {}), n: r.n, p50: r.p50, p95: r.p95, max: r.max, cells: r.cells, hosts: r.hosts, all: r.all })),
      panels,
      memory,
      ...(memoryLabels ? { memory_labels: memoryLabels } : {}),
      memory_empty: { n: emptyMemory.n, p50: emptyMemory.p50 },
      memory_runtime: memoryRuntime,
      memory_window: { first: memoryTimes[0], to: memoryTimes.at(-1) },
    };

const out = {
  rate_card: { ...rateCard.body.pools.general, source: rateCard.url, fetched_at: rateCard.fetched_at },
  source: FACTS_URL,
  ...latency,
  trends,
  history_window: { through, runtime: RUNTIME },
  passed,
  passed_window: passedWindow,
};
writeFileSync(WRITE, `${JSON.stringify(out, null, 1)}\n`);
console.log(`wrote ${WRITE.pathname ?? WRITE}: pass rates ${passedWindow.from.slice(0, 10)} to ${passedWindow.to.slice(0, 10)} (${passed.map((r) => `${r.label} ${r.passed}/${r.attempts}`).join(', ')}), feed published ${facts.published_at}`);
console.log(unmeasured.length
  ? `latency kept from ${latency.window.from.slice(0, 10)} to ${latency.window.to.slice(0, 10)}: fewer than 3 clean samples from ${from.slice(0, 10)} to ${to.slice(0, 10)} for ${unmeasured.join(', ')}`
  : `latency: ${recent.length} clean ${RUNTIME} samples from ${suiteRuns} suite runs, ${latency.window.first} to ${to}${end ? ` (ended at SANDBOX_WINDOW_END ${end})` : ''}, ${panels.length} panels; left out ${unclean.length} of ${kept.size + unclean.length} (${reasons.map((r) => `${r.n} ${r.tag}: ${r.causes.map((c) => `${c.n} ${c.cause}`).join(', ')}`).join('; ')}); labelled ${Object.entries(latency.window.labels ?? {}).filter(([k]) => k !== 'of').map(([k, n]) => `${n} ${k}`).join(', ') || 'none'}; memory from ${memoryRuntime} rows${dropped.length ? `; fewer than 3 samples, left out: ${dropped.join(', ')}` : ''}`);
