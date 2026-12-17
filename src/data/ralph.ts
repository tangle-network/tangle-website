import { smallMultiples, isRefusal, renderFigure, type Figure, type Refusal } from '@tangle-network/charts';
import { sourceDigest } from '../../scripts/example-digest.mjs';
import ralphSource from '../examples/sandboxes/ralph-loop.mts?raw';
import ralphRecord from './runs/sandboxes/ralph-loop.json';
import { hourlyPrice, sandboxRates } from '../components/home/price';

// The home page's Ralph loop section. Every number below is read from a
// recorded production run (scripts/record-examples.mts); the only outside input is the published compute rate card.

type Event = { atMs: number; kind: string; name?: string; line?: number; durationMs?: number; result?: any; data?: any };
const ok = (figure: Figure | Refusal, what: string) => {
  if (isRefusal(figure)) throw new Error(`${what}: ${JSON.stringify(figure)}`);
  return figure;
};

// ---------------------------------------------------------------------------------------------------------------
// Ralph loop
if (ralphRecord.run.exitCode !== 0 || ralphRecord.source.sha256 !== sourceDigest(ralphSource)) {
  throw new Error('src/data/runs/sandboxes/ralph-loop.json is not a passing record of ralph-loop.mts; re-record it.');
}
const events = ralphRecord.events as Event[];
const calls = events.filter(e => e.kind === 'call');
const counts = (text: string) => ({ tests: Number(/^# tests (\d+)$/m.exec(text)?.[1]), pass: Number(/^# pass (\d+)$/m.exec(text)?.[1]) });
const checks = calls.filter(c => c.name === 'exec' && /^# tests \d+$/m.test(c.result?.stdout ?? ''));
const commits = calls.filter(c => c.name === 'exec' && /^pass \d+: /.test(c.result?.stdout ?? ''));
const prompts = calls.filter(c => c.name === 'prompt');
const create = calls.find(c => c.name === 'create')!;
const baseline = counts(checks[0].result.stdout);
// The box size the example asks for, priced on the live rate card the pricing section uses.
const [cpu, memoryMB, diskGB] = ['cpuCores', 'memoryMB', 'diskGB'].map(key => Number(new RegExp(`${key}: (\\d+)`).exec(ralphSource)![1]));
const hourly = hourlyPrice(await sandboxRates(), cpu, memoryMB / 1024, diskGB);

// A pass is its prompt, the test run after it and its commit: from the prompt's start to the commit's end.
export const passes = prompts.map((prompt, i) => {
  const check = checks[i + 1], commit = commits[i];
  const end = commit.atMs + (commit.durationMs ?? 0);
  const stat = String(commit.result.stdout).split('\n');
  const files = stat.filter(line => /^ \S.*\|\s+\d+/.test(line)).map(line => {
    const [, file, n, marks] = /^ (\S+)\s+\|\s+(\d+) ?([+-]*)/.exec(line)!;
    return { file, changed: Number(n), added: [...marks].filter(m => m === '+').length, removed: [...marks].filter(m => m === '-').length };
  });
  const summary = stat.find(line => /files? changed/.test(line))?.trim() ?? '';
  const inserted = Number(/(\d+) insertions?/.exec(summary)?.[1] ?? 0), deleted = Number(/(\d+) deletions?/.exec(summary)?.[1] ?? 0);
  // The agent's own edits during this pass, from its recorded tool calls.
  const edits = events.filter(e => e.kind === 'stream' && e.atMs >= prompt.atMs && e.atMs <= prompt.atMs + (prompt.durationMs ?? 0))
    .map(e => e.data?.part).filter(part => part?.type === 'tool' && part.state?.status === 'completed' && /^(Edit|Write|MultiEdit)$/.test(part.tool))
    .map(part => ({ tool: part.tool as string, file: String(part.state.input?.file_path ?? '').replace(/^.*?\/(src|test)\//, '$1/'),
      removed: String(part.state.input?.old_string ?? ''), added: String(part.state.input?.new_string ?? part.state.input?.content ?? '') }));
  const usage = prompt.result?.usage ?? {};
  return {
    n: i + 1, startMs: prompt.atMs, ms: end - prompt.atMs, agentMs: prompt.durationMs ?? 0,
    subject: stat[0].replace(/^pass \d+: - /, ''), passing: counts(check.result.stdout).pass, tests: counts(check.result.stdout).tests,
    exitCode: check.result.exitCode as number,
    inserted, deleted, files, edits, tokens: (usage.inputTokens ?? 0) + (usage.outputTokens ?? 0), outputTokens: usage.outputTokens ?? 0,
    costUsd: hourly * (end - prompt.atMs) / 3_600_000,
  };
});
const last = passes.at(-1)!;
if (last.exitCode !== 0) throw new Error('The recorded Ralph loop never reached its stop condition.');
const deleted = calls.find(c => c.name === 'delete')!;
export const ralph = {
  runId: ralphRecord.run.id, recordedAt: ralphRecord.run.recordedAt, baseline, passes, hourly, cpu, memoryGB: memoryMB / 1024,
  totalMs: deleted.atMs + (deleted.durationMs ?? 0) - create.atMs,
  computeUsd: hourly * (deleted.atMs + (deleted.durationMs ?? 0) - create.atMs) / 3_600_000,
  tokens: passes.reduce((sum, p) => sum + p.tokens, 0),
  source: ralphSource,
};

const passAxis = { label: 'Pass', domain: [0, passes.length] as [number, number],
  categories: [{ at: 0, label: 'start' }, ...passes.map(p => ({ at: p.n, label: String(p.n) }))] };
let cumulative = 0;
export const ralphFigure = ok(smallMultiples([
  { id: 'tests', label: `Tests passing, of ${baseline.tests}`, unit: 'tests', domain: [0, baseline.tests],
    format: v => String(Math.round(v)),
    targets: [{ from: baseline.tests, to: baseline.tests, label: 'stop: npm test exits 0', kind: 'target' }],
    points: [{ x: 0, y: baseline.pass }, ...passes.map(p => ({ x: p.n, y: p.passing }))],
    marks: [{ at: last.n, label: `pass ${last.n}: all ${last.tests} pass, the loop stops`, kind: 'pass', verdict: 'pass' }] },
  { id: 'seconds', label: 'Seconds per pass', unit: 's', domain: [0, Math.ceil(Math.max(...passes.map(p => p.ms)) / 10000) * 10],
    format: v => String(Math.round(v)), points: passes.map(p => ({ x: p.n, y: Math.round(p.ms / 100) / 10 })) },
  { id: 'cost', label: 'Compute, cumulative USD', unit: 'USD',
    domain: [0, Math.ceil(passes.reduce((s, p) => s + p.costUsd, 0) * 1000) / 1000 * 1.2],
    format: v => v.toFixed(3), points: [{ x: 0, y: 0 }, ...passes.map(p => ({ x: p.n, y: Number((cumulative += p.costUsd).toFixed(5)) }))] },
], {
  x: passAxis, y: { label: '', unit: 'value', domain: [0, 1] }, shared: 'x', columns: 1, noun: 'measure', width: 720, id: 'ralph-passes',
}), 'Ralph loop figure');

export const renderRalph = () => renderFigure(ralphFigure, 1, { presentation: 'plot' });
