// The figures in /blog/ai-agent-sandbox: rows from the site's sandbox benchmark, served at
// https://tangle.tools/benchmarks/, for 2026-12-15 10:03 UTC to 2026-12-17 11:45 UTC. Values are copied
// from that window's data without rounding, converted from milliseconds to seconds.
import { metricBars, type Figure, type Refusal } from './bars';

const BENCHMARKS = { label: 'Tangle sandbox benchmarks', href: 'https://tangle.tools/benchmarks/' };
const PERIOD = '15 Dec 2026 10:03 UTC to 17 Dec 2026 11:45 UTC';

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
      { id: 'ready-p50', label: 'New sandbox, p50', value: 0.54, observations: { count: 34, label: 'creates' }, detail: 'p95 2.60 s' },
      { id: 'ready-p95', label: 'New sandbox, p95', value: 2.598, observations: { count: 34, label: 'creates' } },
      { id: 'resume-p50', label: 'Resume, p50', value: 0.886, observations: { count: 381, label: 'resumes' }, detail: 'p95 3.80 s' },
      { id: 'resume-p95', label: 'Resume, p95', value: 3.804, observations: { count: 381, label: 'resumes' } },
      { id: 'fork-p50', label: 'Fork a snapshot, p50', value: 2.455, observations: { count: 245, label: 'forks' }, detail: 'p95 8.51 s' },
      { id: 'fork-p95', label: 'Fork a snapshot, p95', value: 8.509, observations: { count: 245, label: 'forks' } },
      { id: 'branch16-p50', label: '16 children, median', value: 7.543, observations: { count: 7, label: 'branch calls' } },
    ],
    { measure: 'seconds until the sandbox is ready', unit: '', domain: [0, 10], formatValue: seconds, width: 720, id: 'sandbox-lifecycle-percentiles' },
  ),
  1,
  {
    unit: 'seconds',
    method:
      'Rows from the benchmark panels "Inside create" (Ready, 34 timings), "Lifecycle, base image" (Resume, 381 timings), ' +
      '"Snapshots and checkpoints" (Fork a snapshot, 245 timings) and "Branching" (16 children, 7 timings, the slowest 10.4 s). ' +
      'Every sandbox ran on Firecracker. Times cover the steps that finished.',
  },
);

/** Time from the create call to the coding agent's first reply, for the agents readers ask about most. */
export const firstReply = provenance(
  metricBars(
    [
      { id: 'codex', label: 'Codex', value: 1.963, observations: { count: 7, label: 'replies' } },
      { id: 'opencode', label: 'OpenCode', value: 2.036, observations: { count: 7, label: 'replies' } },
      { id: 'claude', label: 'Claude Code', value: 2.084, observations: { count: 7, label: 'replies' } },
      { id: 'pi', label: 'Pi', value: 3.389, observations: { count: 7, label: 'replies' } },
      { id: 'kimi', label: 'Kimi Code', value: 4.361, observations: { count: 7, label: 'replies' } },
    ],
    { measure: 'seconds from create to first reply, median', unit: '', domain: [0, 5], formatValue: seconds, width: 720, id: 'sandbox-first-reply' },
  ),
  2,
  {
    unit: 'seconds',
    method:
      'Rows from the benchmark panel "First reply, from create": the clock starts at the create call and stops at the coding ' +
      'agent\'s first reply. Each agent was timed 7 times. The slowest reply took 2.8 s for Codex, 3.3 s for OpenCode, 4.7 s for ' +
      'Claude Code, 3.5 s for Pi and 5.2 s for Kimi Code. A synthetic model answered, so the time is the sandbox\'s and the ' +
      'agent\'s own. The benchmarks page lists every agent.',
  },
);

export const sandboxFigures = [lifecycle, firstReply];
