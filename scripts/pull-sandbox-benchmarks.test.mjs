// The pull, run as the page's refresh runs it, over a small feed carrying the labels agent-container's harness publishes
// (tests/harness/sample-settlement.integration.test.ts, sample-windows.integration.test.ts and fleet-quiet-cli.test.ts):
// labelled CLEAN rows stay in the numbers and are counted per row, chart and window; a burst whose one failure is the
// test client's own hold is left out and named; each UNVERIFIED reason gets its own cause; and the create-burst lane's
// fleet_contended_runs must agree with the window's labelled bursts.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const PULL = new URL('./pull-sandbox-benchmarks.mjs', import.meta.url).pathname;
const CONTENDED = ['sample.fleet:contended', 'sample.fleet_load:other creates shared the cell: foreign provisions in flight max 8, quiet bound 3, 3 of 18 samples above it'];
const UNREAD_FLEET = ['sample.fleet:unverified', 'sample.fleet_load:fleet load not read: start unknown, end 1, 1 of 4 samples unread'];
const HOLD_OUTSIDE = ['sample.client_hold:benchmark client held 310 ms (event loop max 310 ms, garbage collector max 0 ms); it fell outside every timed call'];
const HOLD_FAILED = ['sample.client_hold:benchmark client held 310 ms of the 900 ms timed call resume_sandbox (34%, …); the row failed, so its failure stands'];

let minute = 0;
const at = (offset = 0) => new Date(Date.parse('2026-12-16T10:00:00.000Z') + (minute + offset) * 6e4).toISOString();
const record = (journey, fields, { state = 'CLEAN', tags = [], ...rest } = {}) => {
  minute += 1;
  return {
    run_id: 'h-run-1', scenario_id: `${journey}.host-agent-fc`, iteration: minute, timestamp: at(1), target: 'production',
    host_agent_runtime_backend: 'firecracker', cell: 'us1', journey, pass: true, skipped: false,
    tags: [`sample.start:${at()}`, `sample.end:${at(0.5)}`, `sample:${state}`, ...tags], ...fields, ...rest,
  };
};
const unverified = (reason) => record('sandbox_create', { provision_ms: 999 }, { state: 'UNVERIFIED', tags: [`sample.reason:${reason}`] });
const burst = (p50, opts) => record('create_burst', {
  benchmark_preset: 'create-burst', full_scorecard_id: 'full-20261216100000000-abcd-1',
  burst_n10_ok: 10, burst_n10_p50_ms: p50, burst_n10_p90_ms: p50 * 1.5, burst_n25_ok: 25, burst_n25_p50_ms: p50 * 3, burst_n25_p90_ms: p50 * 4,
}, opts);

const records = [
  // Each UNVERIFIED reason the harness gives, inside the window (it ends at the newest CLEAN record).
  unverified('measurement incomplete; final rollout evidence pending'),
  unverified('sample lacks bracketing native release observations'),
  unverified('sample execution window unavailable'),
  unverified('observation deadline expired; orchestrator after: read_failed'),
  unverified('orchestrator after: http_520'),
  // New sandbox: two from a contended leg and one from a leg that never read its fleet, all kept; five draw a daily point.
  record('sandbox_create', { provision_ms: 400 }, { tags: CONTENDED }),
  record('sandbox_create', { provision_ms: 420 }, { tags: CONTENDED }),
  record('sandbox_create', { provision_ms: 440 }, { tags: UNREAD_FLEET }),
  record('sandbox_create', { provision_ms: 460 }),
  record('sandbox_create', { provision_ms: 480 }),
  // Resume: a hold outside the timed call on a passing row, and a material hold on a failing row whose failure stands.
  record('lifecycle_waterfall', { benchmark_preset: 'lifecycle-waterfall', sandbox_profile: 'plain', resume_ms: 300 }, { tags: HOLD_OUTSIDE }),
  record('lifecycle_waterfall', { benchmark_preset: 'lifecycle-waterfall', sandbox_profile: 'plain', resume_ms: 900, pass: false }, { tags: HOLD_FAILED }),
  record('lifecycle_waterfall', { benchmark_preset: 'lifecycle-waterfall', sandbox_profile: 'plain', resume_ms: 320 }),
  ...[700, 720, 740].map((ms) => record('create_first_command', { create_to_first_command_ms: ms })),
  ...[1500, 1600, 1700].map((ms) => record('sandbox_run_stream', { benchmark_preset: 'first-text', backend_type: 'codex', model: 'tangle/canary-echo', create_to_first_text_ms: ms, first_token_ms: ms - 400, peak_memory_mb: 150 })),
  ...[2000, 2100, 2200].map((ms) => record('snapshot_fork', { provision_ms: ms })),
  ...[3000, 3100, 3200].map((ms) => record('branch_fanout', { branch_n16_first_command_ms: ms })),
  ...[60, 61, 62].map((mb) => ({ ...record('compute_parity', { peak_memory_mb: mb }), scenario_id: 'compute.parity.create.host-agent-fc' })),
  // Many at once: two contended bursts, one quiet, and between them one an older harness marked CLEAN whose one failure
  // was the client (the window ends at the newest CLEAN record, so a held burst after it would fall outside).
  burst(1000, { tags: CONTENDED }),
  burst(5000, {
    pass: false, error_code: 'CLIENT_HELD', error_phase: 'client',
    error: 'assertions failed: client never held (expected the benchmark client\'s event loop and garbage collector held under 250 ms, actual loop max 1296 ms (p99 527), gc max 6 ms (total 6)); client never held (expected …, actual loop max 8724 ms (p99 69), gc max 2 ms (total 2))',
  }),
  burst(1100, { tags: CONTENDED }),
  burst(1200),
];
const burstRun = { id: 'full-20261216100000000-abcd', started_at: '2026-12-16T09:00:00.000Z', recorded_at: '2026-12-16T10:01:00.000Z' };
const feed = (laneBurst) => ({
  published_at: at(5),
  rate_card: [{ route: '/v1/pricing/sandboxes', url: 'https://sandbox.tangle.tools/v1/pricing/sandboxes', fetched_at: at(5), status: 200, body: { pools: { general: { minChargeHourUsd: 0.01 } } } }],
  lanes: { 'create-burst': { run: burstRun, burst: laneBurst } },
  daily_matrix: { runs: [{ id: 'full-20261216100000000-abcd', attempt: '1', outcomes: {}, records }] },
});
const lane = (contended) => [10, 25].map((size) => ({ size, runtime_backend: 'firecracker', runs: 4, ...(contended ? { fleet_contended_runs: contended } : {}) }));

const pull = (laneBurst, samples = records, publishedAt = at(5), moreRuns = []) => {
  const input = feed(laneBurst);
  input.daily_matrix.runs[0].records = samples;
  input.daily_matrix.runs.push(...moreRuns);
  input.published_at = publishedAt;
  const dir = mkdtempSync(join(tmpdir(), 'pull-bench-'));
  writeFileSync(join(dir, 'feed.json'), JSON.stringify(input));
  const env = { ...process.env, SANDBOX_FACTS_FILE: join(dir, 'feed.json'), SANDBOX_OUT: join(dir, 'sandbox.json') };
  delete env.SANDBOX_WINDOW_END;
  const run = spawnSync(process.execPath, [PULL], { encoding: 'utf8', env });
  return { ...run, out: run.status === 0 ? JSON.parse(readFileSync(join(dir, 'sandbox.json'), 'utf8')) : null };
};
const panel = (out, title) => out.panels.find((p) => p.title === title);
const rowOf = (out, title, label) => panel(out, title).rows.find((r) => r.label === label);

test('labelled CLEAN rows stay in the numbers, counted per row, chart and window', () => {
  const { status, stderr, out } = pull(lane(2));
  assert.equal(status, 0, stderr);
  const ready = rowOf(out, 'Inside create', 'Ready');
  assert.equal(ready.n, 5);
  assert.deepEqual(ready.labels, { of: 5, contended: 2, fleet_unread: 1 });
  assert.equal(out.headline.find((h) => h.label === 'New sandbox').n, 5);
  const resume = rowOf(out, 'Lifecycle, base image', 'Resume');
  assert.equal(resume.n, 3);
  assert.equal(resume.failed, 1);
  assert.deepEqual(resume.labels, { of: 3, client_hold: 2 });
  assert.deepEqual(panel(out, 'Lifecycle, base image').labels, { of: 3, client_hold: 2 });
  assert.equal(rowOf(out, 'First command', 'Both').labels, undefined);
  assert.equal(panel(out, 'First command').labels, undefined);
  assert.deepEqual(out.window.labels, { of: out.window.samples, contended: 4, fleet_unread: 1, client_hold: 2 });
  assert.deepEqual(out.trends.find((t) => t.title === 'New sandbox, daily').labels, { of: 5, contended: 2, fleet_unread: 1 });
  assert.equal(out.trends.find((t) => t.title === 'Fork a snapshot, daily').labels, undefined, 'under 5 samples a day draws no point');
});

test('a burst whose one failure was the test client is left out, named, and its p90 kept beside the others', () => {
  const { status, stderr, out } = pull(lane(2));
  assert.equal(status, 0, stderr);
  const ten = rowOf(out, 'Many at once', '10 at once');
  assert.equal(ten.n, 3);
  assert.equal(ten.failed, 0);
  assert.equal(ten.max, 1200);
  assert.deepEqual(ten.labels, { of: 3, contended: 2 });
  assert.equal(ten.burst.p90_max, 1800);
  assert.deepEqual(ten.burst.client_held, { n: 1, hold_max_ms: 8724, p90_max: 7500 });
  const bursts = records.filter((r) => r.journey === 'create_burst' && !r.error_code);
  assert.equal(ten.burst.from, bursts[0].tags[0].slice('sample.start:'.length));
  assert.equal(ten.burst.to, bursts.at(-1).tags[1].slice('sample.end:'.length));
  assert.deepEqual(rowOf(out, 'Many at once', '25 at once').burst.client_held, { n: 1, hold_max_ms: 8724, p90_max: 20000 });
  const held = out.left_out.reasons.find((r) => r.tag === 'CLIENT_HELD');
  assert.deepEqual({ n: held.n, causes: held.causes.map((c) => [c.cause, c.n]) }, { n: 1, causes: [['held', 1]] });
});

test('a limit on bursts per run is named and dated while the window also holds bursts from before it', () => {
  const later = [burst(900), burst(950), burst(980)];
  const withLimit = (samples, contended) => pull(lane(contended), samples, at(5), [{ id: 'full-20261217100000000-abcd', attempt: '1', outcomes: { round_limit: '24' }, records: later }]);
  const mixed = withLimit(records, 2);
  assert.equal(mixed.status, 0, mixed.stderr);
  for (const label of ['10 at once', '25 at once']) {
    const { n, burst: drawn } = rowOf(mixed.out, 'Many at once', label);
    assert.equal(n, 6);
    assert.deepEqual(drawn.run_limit, { n: 24, since: later[0].tags[0].slice('sample.start:'.length) });
  }
  const after = withLimit(records.filter((r) => r.journey !== 'create_burst'), 0);
  assert.equal(after.status, 0, after.stderr);
  assert.equal(rowOf(after.out, 'Many at once', '10 at once').burst.run_limit, undefined);
  assert.equal(rowOf(pull(lane(2)).out, 'Many at once', '10 at once').burst.run_limit, undefined);
});

test('each UNVERIFIED reason counts under its own cause', () => {
  const { status, stderr, out } = pull(lane(2));
  assert.equal(status, 0, stderr);
  const unverifiedReason = out.left_out.reasons.find((r) => r.tag === 'UNVERIFIED');
  assert.equal(unverifiedReason.n, 5);
  assert.deepEqual(Object.fromEntries(unverifiedReason.causes.map((c) => [c.cause, c.n])), { unread: 2, unfinished: 1, unwindowed: 1, unbracketed: 1 });
  assert.equal(out.left_out.measurements, out.window.samples + 6);
});

test("the create-burst lane's fleet_contended_runs must match the window's labelled bursts", () => {
  const { status, stderr } = pull(lane(1));
  assert.notEqual(status, 0);
  assert.match(stderr, /lane's run full-20261216100000000-abcd has fleet_contended_runs 1 for 10 at once, but its records here carry sample\.fleet:contended on 2/);
  assert.equal(pull(lane(0)).status, 1, 'a lane without the field counts none');
});

test('daily history advances through partial releases, preserves failures and pools raw timings every Monday UTC', () => {
  const rows = records.filter((r) => r.journey !== 'create_first_command');
  const timed = (day, ms, pass = true) => record('sandbox_create', {
    timestamp: `2026-12-${day}T01:00:00.000Z`, provision_ms: ms, pass,
  });
  rows.push(timed(17, 10), timed(17, 20));
  rows.push(...[100, 110, 120, 130].map((ms) => timed(19, ms)), timed(19, 45000, false));
  // Include both kinds of untimed outcome and a failure on a day below the daily minimum.
  rows.push(timed(19, undefined, false), timed(19, 0), timed(17, null, false));
  rows.push({ ...unverified('sample execution window unavailable'), timestamp: '2026-12-20T01:00:00.000Z' });
  const { status, stderr, out } = pull(lane(2), rows, '2026-12-21T02:00:00.000Z');
  assert.equal(status, 0, stderr);
  const trend = out.trends.find((t) => t.title === 'New sandbox, daily');
  const line = trend.lines[0];
  assert.equal(out.history_window.through, '2026-12-21T02:00:00.000Z');
  assert.deepEqual(line.days.map((d) => d.day), ['2026-12-16', '2026-12-19']);
  assert.deepEqual(line.days[1], {
    day: '2026-12-19', n: 5, p50: 120, p95: null, max: 45000, measured: 1, failed: 1, runsFailed: 2, untimed: 2,
  });
  assert.deepEqual(line.gaps.map((d) => d.day), line.breaks);
  assert.deepEqual(line.gaps.map((d) => d.ms), [[10, 20], [], [], []]);
  assert.equal(line.gaps[0].untimed, 1);
  assert.equal(line.gaps[2].unverified, 1);
  assert.deepEqual(line.weekBreaks, ['2026-12-21']);
  assert.equal(line.weeks.length, 1);
  assert.equal(line.weeks[0].day, '2026-12-14');
  assert.equal(line.weeks[0].measured, 3);
  assert.equal(line.weeks[0].n, 12);
  // Two creates never finished; the 45-second one did, and its run failed later.
  assert.equal(line.weeks[0].failed, 2);
  assert.equal(line.weeks[0].runsFailed, 3);
  assert.deepEqual(line.runs, { attempts: 15, failed: 3, here: 2, unnamed: 0, before: 0, after: 1 });
  assert.equal(line.weeks[0].untimed, 3);
  assert.equal(line.weeks[0].max, 45000);
});

test('a failed run counts on the row of the step that failed, and once for the chart', () => {
  const chain = (fields) => record('lifecycle_waterfall', { benchmark_preset: 'lifecycle-waterfall', sandbox_profile: 'desktop', create_ms: 400, stop_ms: 200, resume_ms: 300, delete_ms: 100, ...fields });
  const check = (name, actual) => ({ pass: false, assertions: [{ name, status: 'fail', actual }] });
  const samples = [...records, chain(), chain(), chain(),
    chain(check('stop_settled_before_resume', 'the stopped box reads failed, lifecycleState unreported')),
    chain({ stop_ms: null, resume_ms: null, ...check('stop_completed', 'database is locked') }),
    // A fork that threw carries the time of the sandbox it was copying (7 ms here) and the whole run as its total. That time
    // must reach no published number, and neither may one with a part missing or the wrong files in the fork. A fork that
    // finished keeps its time when a later check fails: its total is the snapshot plus the fork.
    ...['snapshot', 'checkpoint'].flatMap((kind) => [
      record(`${kind}_fork`, { [`${kind}_create_ms`]: 900, provision_ms: 7, total_ms: 30000, pass: false, error: `${kind}_fork failed: no room` }),
      record(`${kind}_fork`, { provision_ms: 7, total_ms: 7, pass: false, error: 'File not found' }),
      record(`${kind}_fork`, { [`${kind}_create_ms`]: 900, provision_ms: 7, total_ms: 907, ...check('snapshot_contents_preserved', 'empty'), error: 'assertions failed: snapshot_contents_preserved' }),
      record(`${kind}_fork`, { [`${kind}_create_ms`]: 900, provision_ms: 9000, total_ms: 9900, ...check('snapshot_deleted', 'pending'), error: 'assertions failed: snapshot_deleted' }),
    ]),
    ...[2300, 2400, 2500, 2600, 2700, 2800].map((ms) => record('snapshot_fork', { provision_ms: ms })),
    ...[1100, 1200].map((ms) => record('checkpoint_fork', { provision_ms: ms })),
    record('snapshot_fork', { provision_ms: null, pass: false, error: 'create_sandbox failed: no room' }),
    // A create by size that threw and a first call with no good answer carry the time they took to fail (9,000 ms here),
    // which must not be drawn. One that finished keeps its time when the clean-up fails.
    ...[500, 510].map((ms) => record('compute.size.small', { create_ms: ms, operation_ms: ms })),
    record('compute.size.small', { create_ms: 530, operation_ms: 530, ...check('tracked_resources_settled', 'pending'), error: 'assertions failed: tracked_resources_settled' }),
    record('compute.size.small', { operation_ms: 9000, pass: false, error: 'compute_create failed: no room' }),
    ...[{ first_call_ms: 100 }, { first_call_ms: 110 }, { first_call_ms: 130, ...check('tracked_resources_settled', 'pending') }, { first_call_ms: 9000, ...check('first_call_authenticated', 'direct path failed') }]
      .map((fields) => record('first_call', { scenario_id: 'first-call.direct.host-agent-fc', ...fields }))];
  const { status, stderr, out } = pull(lane(2), samples);
  assert.equal(status, 0, stderr);
  const chart = panel(out, 'Lifecycle, desktop image');
  assert.deepEqual(chart.rows.map((r) => [r.label, r.failed, r.not_reached ?? 0]), [['Create', 0, 0], ['Stop', 2, 0], ['Resume', 0, 1], ['Delete', 0, 0]]);
  assert.deepEqual([chart.runs, chart.stop_fault, chart.other_failures], [{ attempts: 5, failed: 2, shown: 2 }, { n: 1, resumed: 1 }, [{ step: 'Stop', n: 1 }]]);
  const fork = rowOf(out, 'Snapshots and checkpoints', 'Fork a snapshot');
  assert.deepEqual([fork.n, fork.p50, fork.attempts, fork.failed, fork.not_reached], [10, 2400, 14, 3, 1]);
  const checkpoint = rowOf(out, 'Snapshots and checkpoints', 'Fork a checkpoint');
  assert.deepEqual([checkpoint.n, checkpoint.p50, checkpoint.max, checkpoint.attempts, checkpoint.failed], [3, 1200, 9000, 6, 3]);
  const region = rowOf(out, 'By region', 'Fork, us1'), headline = out.headline.find((h) => h.label === 'Fork a snapshot');
  assert.deepEqual([region.n, region.p50, region.max, region.cells, headline.n, headline.p50], [10, 2400, 9000, { us1: 10 }, 10, 2400]);
  const sized = rowOf(out, 'Create by size', 'Small'), call = rowOf(out, 'First authenticated Router call (GET /v1/key)', 'Direct');
  assert.deepEqual([sized.n, sized.p50, sized.max, sized.attempts, sized.failed], [3, 510, 530, 4, 1]);
  assert.deepEqual([call.n, call.p50, call.max, call.attempts, call.failed], [3, 110, 130, 4, 1]);
  const line = out.trends.find((t) => t.title === 'Fork a snapshot, daily').lines[0];
  for (const [point] of [line.days, line.weeks]) {
    assert.deepEqual([point.n, point.p50, point.max, point.untimed, point.failed, point.notReached, point.runsFailed], [10, 2400, 9000, 4, 3, 1, 5]);
  }
});
