// The figures in /blog/ai-agent-sandbox. All three are rows from the site's sandbox benchmark, served at
// https://tangle.tools/benchmarks/, for the window 2026-11-02 16:25 UTC to 2026-11-09 16:25 UTC. Values are copied
// without rounding, converted from milliseconds to seconds, from scripts/pull-sandbox-benchmarks.mjs run over a full copy
// of the feed with SANDBOX_WINDOW_END=2026-11-09T16:25:11.937Z, counting every row not marked Firecracker (the page
// counted those then). It counts a record identical in every field once, so the window holds 9,440 samples, not 11,066.
import { metricBars, type Figure, type Refusal } from '@tangle-network/charts';

const BENCHMARKS = { label: 'Tangle sandbox benchmarks', href: 'https://tangle.tools/benchmarks/' };
const PERIOD = '2 Nov 2026 16:25 UTC to 9 Nov 2026 16:25 UTC';

type Provenance = { unit: string; method: string };

const provenance = (figure: Figure | Refusal, n: number, p: Provenance) =>
  'refused' in figure
    ? figure
    : {
        ...figure,
        status: 'measured' as const,
        period: PERIOD,
        unit: p.unit,
        note: { ...figure.note, method: p.method },
        sources: [{ label: 'Measurement notes', href: `#note-${n}` }, BENCHMARKS],
      };

const seconds = (value: number) => `${value.toFixed(value < 10 ? 2 : 1)} s`;

/** Lifecycle timings: a new sandbox, a resume, a fork from a snapshot, and branching into 16 children. */
export const lifecycle = provenance(
  metricBars(
    [
      { id: 'ready-p50', label: 'New sandbox, p50', value: 1.468, observations: { count: 351, label: 'creates' }, detail: 'p95 12.3 s' },
      { id: 'ready-p95', label: 'New sandbox, p95', value: 12.314, observations: { count: 351, label: 'creates' } },
      { id: 'resume-p50', label: 'Resume, p50', value: 4.581, observations: { count: 146, label: 'resumes' }, detail: 'p95 9.8 s' },
      { id: 'resume-p95', label: 'Resume, p95', value: 9.832, observations: { count: 146, label: 'resumes' } },
      { id: 'fork-p50', label: 'Fork a snapshot, p50', value: 1.898, observations: { count: 360, label: 'forks' }, detail: 'p95 16.8 s' },
      { id: 'fork-p95', label: 'Fork a snapshot, p95', value: 16.799, observations: { count: 360, label: 'forks' } },
      { id: 'branch16-p50', label: '16 children, p50', value: 12.145, observations: { count: 111, label: 'branch calls' }, detail: 'p95 40.1 s' },
      { id: 'branch16-p95', label: '16 children, p95', value: 40.134, observations: { count: 111, label: 'branch calls' } },
    ],
    { measure: 'seconds until the sandbox is ready', unit: '', domain: [0, 50], formatValue: seconds, width: 720, id: 'sandbox-lifecycle-percentiles' },
  ),
  1,
  {
    unit: 'seconds',
    method:
      'Rows from the benchmark panels "Inside create" (Ready: 351 timings from 382 runs; 31 creates failed), "Lifecycle, base ' +
      'image" (Resume: 146 timings from 158 runs), "Snapshots and checkpoints" (Fork a snapshot: 360 timings from 442 runs; the ' +
      'other 82 failed before the fork) and "Branching" (16 children: 111 timings from 187 runs; 69 of the others had no sandbox ' +
      'to branch from). Each run counts once. The percentiles cover the steps that finished. The runs used containers; 24 of the ' +
      '351 new-sandbox records do not name a runtime. These are our own measurements and are not comparable with start times ' +
      'other providers publish.',
  },
);

/** Time from the create call to the coding agent's first reply, for the agents readers ask about most. */
export const firstReply = provenance(
  metricBars(
    [
      { id: 'codex-p50', label: 'Codex, p50', value: 3.713, observations: { count: 31, label: 'replies' }, detail: 'p95 24.7 s' },
      { id: 'codex-p95', label: 'Codex, p95', value: 24.718, observations: { count: 31, label: 'replies' } },
      { id: 'droid-p50', label: 'Factory Droid, p50', value: 3.8, observations: { count: 29, label: 'replies' }, detail: 'p95 12.3 s' },
      { id: 'droid-p95', label: 'Factory Droid, p95', value: 12.268, observations: { count: 29, label: 'replies' } },
      { id: 'claude-p50', label: 'Claude Code, p50', value: 4.113, observations: { count: 32, label: 'replies' }, detail: 'p95 17.8 s' },
      { id: 'claude-p95', label: 'Claude Code, p95', value: 17.844, observations: { count: 32, label: 'replies' } },
      { id: 'opencode-p50', label: 'OpenCode, p50', value: 7.781, observations: { count: 32, label: 'replies' }, detail: 'p95 22.4 s' },
      { id: 'opencode-p95', label: 'OpenCode, p95', value: 22.445, observations: { count: 32, label: 'replies' } },
    ],
    { measure: 'seconds from create to first reply', unit: '', domain: [0, 25], formatValue: seconds, width: 720, id: 'sandbox-first-reply' },
  ),
  2,
  {
    unit: 'seconds',
    method:
      'Rows from the benchmark panel "First reply, from create": the clock starts at the create call and stops at the coding ' +
      'agent\'s first reply. Runs: Codex 34, Factory Droid 32, Claude Code 35, OpenCode 35; 3 failed for each. Each run counts ' +
      'once. The panel has ten agents, with medians from Prime Agent at 3.6 s to OpenClaw at 25.1 s. With the sandbox already ' +
      'running, timed from the prompt to the first text at the test client, the medians were Codex 1.9 s, Claude Code 2.1 s and ' +
      'OpenCode 4.5 s. Every reply came from Tangle\'s synthetic model, which makes no model call, so a real model adds its own ' +
      'time.',
  },
);

/** Share of benchmark runs that failed any check, by test. */
export const failures = provenance(
  metricBars(
    [
      { id: 'inside-create', label: 'Inside create', value: (48 / 382) * 100, observations: { count: 382, label: 'runs' }, detail: '48 failed' },
      { id: 'lifecycle', label: 'Lifecycle, base image', value: (23 / 158) * 100, observations: { count: 158, label: 'runs' }, detail: '23 failed' },
      { id: 'snapshots', label: 'Snapshots', value: (82 / 442) * 100, observations: { count: 442, label: 'runs' }, detail: '82 failed' },
      { id: 'branching', label: 'Branching', value: (80 / 187) * 100, observations: { count: 187, label: 'runs' }, detail: '80 failed' },
    ],
    { measure: 'runs that failed a check', unit: '', domain: [0, 50], formatValue: (value) => `${Math.round(value)}%`, width: 720, id: 'sandbox-failed-attempts' },
  ),
  3,
  {
    unit: 'percent of runs in the benchmark',
    method:
      'Runs that failed any check divided by runs, each run counted once: "Inside create" 48 of 382, "Lifecycle, base image" 23 of ' +
      '158, "Snapshots and checkpoints" (snapshot and fork) 82 of 442, "Branching" 80 of 187. By step: 31 of the 48 failed at the ' +
      'create, and 17 later. All 82 snapshot failures came before the fork: 81 creates were refused and one snapshot failed. Of the ' +
      '80 branching failures, 69 creates were refused, 7 runs did not get all their children, and 4 failed only in the clean-up. ' +
      'These are failed runs in our test, not a service level. Read the benchmarks page for the current window.',
  },
);

export const sandboxFigures = [lifecycle, firstReply, failures];
