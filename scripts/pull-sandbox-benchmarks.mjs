// Pull the sandbox benchmarks into src/data/benchmarks/sandbox.json from the production facts feed,
// https://facts.tangle.tools/sandbox.json (agent-container tools/sandbox-facts).
//
// Every number comes from the feed's raw records over the last 7 days: production, on the runtime a customer's create gets
// by default, not skipped, and marked CLEAN, so a sample taken while a release landed counts nowhere. Failed attempts that
// recorded a time stay in. A new chart is one entry in `panels`; the page draws whatever is here. The headline's new
// sandbox pools the By region create rows.
// SANDBOX_FACTS_FILE=<path> reads a downloaded copy of the feed instead of fetching it.
import { readFileSync, writeFileSync } from 'node:fs';

const FACTS_URL = 'https://facts.tangle.tools/sandbox.json';
const OUT = new URL('../src/data/benchmarks/sandbox.json', import.meta.url);
const WINDOW_MS = 7 * 864e5;
// A create that names no runtime gets a Firecracker microVM first (agent-container #27540, 17 Dec 2026), so the page counts
// Firecracker rows; until then it counted Docker rows.
const RUNTIME = 'firecracker';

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
const seen = new Set();
const counted = (r) => r.target === 'production' && !r.skipped && r.tags?.includes('sample:CLEAN');
const both = members(field(members(field(top, 'daily_matrix')[1]), 'runs')[1])
  .flatMap((run) => value(run).records.filter(counted))
  .filter((r) => { const key = JSON.stringify(r); return !seen.has(key) && seen.add(key); });
const clean = both.filter((r) => r.host_agent_runtime_backend === RUNTIME);
const to = clean.map((r) => r.timestamp).sort().at(-1);
const from = new Date(Date.parse(to) - WINDOW_MS).toISOString();
const recent = clean.filter((r) => r.timestamp >= from);

// Nearest rank, as the feed computes it, with the distribution-free 95% interval from the binomial ranks.
const pick = (sorted, rank) => sorted[Math.min(sorted.length - 1, Math.max(0, rank))];
const quantile = (sorted, q) => {
  const n = sorted.length, half = 1.96 * Math.sqrt(n * q * (1 - q));
  return { value: pick(sorted, Math.ceil(q * n) - 1), band: [pick(sorted, Math.floor(n * q - half) - 1), pick(sorted, Math.ceil(n * q + half))] };
};
const stats = (values) => {
  const sorted = values.filter((v) => v > 0).map(Math.round).sort((a, b) => a - b);
  if (sorted.length < 3) return null;
  const p50 = quantile(sorted, 0.5), p95 = sorted.length >= 5 ? quantile(sorted, 0.95) : null;
  return { n: sorted.length, p50: p50.value, p50_band: p50.band, p95: p95?.value ?? null, p95_band: p95?.band ?? null };
};
const row = (label, records, field, extra = {}) => {
  const s = stats(records.map((r) => r[field]));
  return s && { label, ...s, attempts: records.length, failed: records.filter((r) => !r.pass).length, ...extra };
};
const present = (rows) => rows.filter(Boolean);
const journey = (name, where = () => true) => recent.filter((r) => r.journey === name && where(r));
const steps = (records, fields) => present(fields.map(([label, field]) => row(label, records, field)));

const AGENTS = {
  codex: ['Codex', '/images/harness/codex.png'], prime: ['Prime Agent', '/images/harness/prime-agent.png'], 'claude-code': ['Claude Code', '/images/harness/claude-code.svg'],
  pi: ['Pi', '/images/harness/pi.svg'], 'factory-droids': ['Factory Droid'], opencode: ['OpenCode', '/images/harness/opencode.svg'], 'kimi-code': ['Kimi Code', '/images/harness/kimi-code.png'],
  hermes: ['Hermes', '/images/harness/hermes.png'], acp: ['Hermes over ACP'], openclaw: ['OpenClaw', '/images/harness/openclaw.png'],
};
const byAgent = (records, field) => present(Object.entries(AGENTS).map(([id, [label, logo]]) => row(label, records.filter((r) => r.backend_type === id), field, logo ? { logo } : {}))).sort((a, b) => a.p50 - b.p50);

const LIFECYCLE = [['Create', 'create_ms'], ['Snapshot', 'snapshot_create_ms'], ['Stop', 'stop_ms'], ['Resume', 'resume_ms'], ['Restore', 'restore_ms'], ['Branch', 'branch_ms'], ['Delete child', 'delete_child_ms'], ['Delete snapshot', 'snapshot_delete_ms'], ['Delete', 'delete_ms']];
const lifecycle = (profile) => steps(journey('lifecycle_waterfall', (r) => r.sandbox_profile === profile), LIFECYCLE);
const replies = journey('sandbox_run_stream');
const firstText = replies.filter((r) => r.benchmark_preset === 'first-text');
const firstCommand = journey('create_first_command');
const fanout = journey('branch_fanout');
const region = (label, name, field) => ['eu1', 'us1'].map((cell) => row(`${label}, ${cell}`, journey(name, (r) => r.cell === cell), field));
const firstCall = (label, path) => row(label, journey('first_call', (r) => r.scenario_id?.startsWith(`first-call.${path}.`)), 'first_call_ms');
const size = (name) => row(name[0].toUpperCase() + name.slice(1), journey(`compute.size.${name}`), 'operation_ms');
const bursts = facts.lanes['create-burst'].burst.filter((b) => b.runtime_backend === RUNTIME).map((b) => ({ label: `${b.size} at once`, n: b.ok, p50: Math.round(b.p50_ms), p50_band: null, p95: null, p95_band: null, attempts: b.asked, failed: b.asked - b.ok, p90: Math.round(b.p90_ms) }));
const hundred = stats(recent.map((r) => r.burst_matched_n100_p50_ms));

const firstReplies = byAgent(firstText, 'create_to_first_text_ms');
const panels = [
  { title: 'Lifecycle, base image', rows: lifecycle('plain') },
  { title: 'Lifecycle, desktop image', rows: lifecycle('desktop') },
  { title: 'By region', rows: present([...region('Create', 'sandbox_create', 'provision_ms'), ...region('First command', 'create_first_command', 'create_to_first_command_ms'), ...region('Fork', 'snapshot_fork', 'provision_ms'), ...region('First reply', 'sandbox_run_stream', 'create_to_first_text_ms')]) },
  { title: 'First reply, from create', rows: firstReplies },
  { title: 'First reply, sandbox running', rows: byAgent(replies, 'turn_first_text_ms') },
  { title: 'Inside an agent turn', rows: steps(replies, [['Open the stream', 'sse_connect_ms'], ['Start the run', 'turn_agent_run_start_ms'], ['Spawn the agent', 'turn_harness_spawn_ms'], ['Agent ready', 'turn_harness_ready_ms'], ['First model request', 'turn_first_model_request_ms'], ['First model byte', 'turn_first_upstream_byte_ms'], ['First token', 'first_token_ms'], ['First text', 'turn_first_text_ms'], ['Text reaches you', 'first_text_transit_ms'], ['Task complete', 'task_complete_ms']]) },
  { title: 'Inside create', rows: steps(journey('sandbox_create'), [['Pick a host', 'host_select_ms'], ['Sign the token', 'mint_wait_ms'], ['Worker checks', 'worker_preflight_ms'], ['Host starts it', 'host_create_route_ms'], ['Orchestrator', 'orchestrator_ms'], ['Ready', 'provision_ms']]) },
  { title: 'First model call', rows: present([firstCall('Direct', 'direct'), firstCall('Exec', 'exec'), firstCall('Terminal', 'terminal'), firstCall('Startup script', 'startup')]) },
  { title: 'Snapshots and checkpoints', rows: present([row('Snapshot', journey('snapshot_fork'), 'snapshot_create_ms'), row('Fork a snapshot', journey('snapshot_fork'), 'provision_ms'), row('Checkpoint', journey('checkpoint_fork'), 'checkpoint_create_ms'), row('Fork a checkpoint', journey('checkpoint_fork'), 'provision_ms')]) },
  // Two per row: a panel is drawn at its cell's width, and the grid (src/data/benchmarks/grid.ts) refuses a cell too
  // narrow for the charts library to draw into, which span 3 was.
  { title: 'First command', span: 6, rows: steps(firstCommand, [['Create', 'create_ms'], ['Run it', 'first_exec_ms'], ['Both', 'create_to_first_command_ms']]) },
  { title: 'Create by size', span: 6, rows: present(['nano', 'small', 'medium', 'large'].map(size)) },
  { title: 'Branching', span: 6, rows: present([1, 4, 16].flatMap((k) => row(`${k} ${k === 1 ? 'child' : 'children'}`, fanout, `branch_n${k}_first_command_ms`))) },
  { title: 'Many at once', span: 6, rows: [...bursts, ...(hundred ? [{ label: '100 at once', ...hundred, attempts: hundred.n, failed: 0 }] : [])] },
];

const PASS_LABELS = { 'lifecycle-waterfall': 'Lifecycle', 'first-call': 'First model call', 'snapshot-fork': 'Snapshot forks', quality: 'Compute checks', 'first-text': 'First reply', 'branch-fanout': 'Branching', 'staging-benchmark': 'Full suite', 'create-matrix': 'Create matrix' };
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
const passedWindow = { ...(fromFeed ? { from: published.from, to: published.to } : { from: suiteFrom, to: suiteTo }), target: floor, runtime: RUNTIME };

const days = [...new Set(clean.map((r) => r.timestamp.slice(0, 10)))].sort();
const trend = (title, name, field) => ({ title, days: days.flatMap((day) => { const s = stats(clean.filter((r) => r.journey === name && r.timestamp.startsWith(day)).map((r) => r[field])); return s?.p95 ? [{ day, n: s.n, p50: s.p50, p95: s.p95 }] : []; }) });

const find = (title, label) => panels.find((p) => p.title === title).rows.find((r) => r.label === label);
const rateCard = facts.rate_card.find((r) => r.route === '/v1/pricing/sandboxes');
if (rateCard?.status !== 200) throw new Error('facts feed carries no sandbox rate card');

// Pass rates carry their own window and refresh on every pull. The latency block (headline, panels, memory, trends) needs
// each headline row and the empty-sandbox memory row measured in this window; when one is not, the latency block stays
// as last published, under its own window, instead of the whole pull failing: on 16 Dec 2026 one missing row (First
// command, 1 sample in 7 days) had kept the pass rates 13 days old.
const headlineRows = [['New sandbox', row('New sandbox', journey('sandbox_create'), 'provision_ms')], ['First command', find('First command', 'Both')], ['First agent reply', firstReplies[0]], ['Resume', find('Lifecycle, base image', 'Resume')], ['Fork a snapshot', find('Snapshots and checkpoints', 'Fork a snapshot')], ['16 branches', find('Branching', '16 children')]];
// Peak memory, by agent and for a sandbox created with no agent (agent: false, the floor every agent bar sits on). Firecracker
// rows record no peak_memory_mb (17 Dec 2026: compute.parity.create.host-agent-fc carries none), so until they do, the memory
// chart and its floor count Docker rows in the same window and the page names Docker beside them.
const memoryRuntime = recent.some((r) => r.peak_memory_mb > 0) ? RUNTIME : 'docker';
const memoryRows = both.filter((r) => r.host_agent_runtime_backend === memoryRuntime && r.timestamp >= from);
const memory = byAgent(memoryRows.filter((r) => r.journey === 'sandbox_run_stream' && r.benchmark_preset === 'first-text'), 'peak_memory_mb');
const emptyMemory = stats(memoryRows.filter((r) => r.scenario_id === `compute.parity.create.host-agent-${memoryRuntime === 'docker' ? 'dk' : 'fc'}`).map((r) => r.peak_memory_mb));
const unmeasured = [...headlineRows.filter(([, r]) => !r).map(([label]) => label), ...(emptyMemory ? [] : ['Empty sandbox memory'])];
const previous = JSON.parse(readFileSync(OUT, 'utf8'));
// Panel rows the last pull printed that this one leaves out for want of 3 samples, so a refresh says what the page lost.
const dropped = previous.panels.flatMap((p) => p.rows.filter((r) => !panels.find((q) => q.title === p.title)?.rows.some((x) => x.label === r.label)).map((r) => `${p.title}: ${r.label}`));
const latency = unmeasured.length
  ? (({ window, headline, panels, memory, memory_empty, memory_runtime, trends }) => ({ window, headline, panels, memory, memory_empty, memory_runtime, trends }))(previous)
  : {
      window: { from, to, samples: recent.length, runtime: RUNTIME },
      headline: headlineRows.map(([label, r]) => ({ label, p50: r.p50, p95: r.p95 })),
      panels,
      memory,
      memory_empty: { n: emptyMemory.n, p50: emptyMemory.p50 },
      memory_runtime: memoryRuntime,
      trends: [trend('New sandbox, daily', 'lifecycle_waterfall', 'create_ms'), trend('First reply, daily', 'sandbox_run_stream', 'create_to_first_text_ms'), trend('Fork a snapshot, daily', 'snapshot_fork', 'provision_ms')],
    };

const out = {
  rate_card: { ...rateCard.body.pools.general, source: rateCard.url, fetched_at: rateCard.fetched_at },
  source: FACTS_URL,
  ...latency,
  passed,
  passed_window: passedWindow,
};
writeFileSync(OUT, `${JSON.stringify(out, null, 1)}\n`);
console.log(`wrote ${OUT.pathname}: pass rates ${passedWindow.from.slice(0, 10)} to ${passedWindow.to.slice(0, 10)} (${passed.map((r) => `${r.label} ${r.passed}/${r.attempts}`).join(', ')}), feed published ${facts.published_at}`);
console.log(unmeasured.length
  ? `latency kept from ${latency.window.from.slice(0, 10)} to ${latency.window.to.slice(0, 10)}: fewer than 3 clean samples from ${from.slice(0, 10)} to ${to.slice(0, 10)} for ${unmeasured.join(', ')}`
  : `latency: ${recent.length} clean ${RUNTIME} samples from ${from.slice(0, 10)} to ${to.slice(0, 10)}, ${panels.length} panels; memory from ${memoryRuntime} rows${dropped.length ? `; fewer than 3 samples, left out: ${dropped.join(', ')}` : ''}`);
