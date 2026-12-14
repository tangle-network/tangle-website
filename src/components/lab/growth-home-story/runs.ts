// Build-time facts for the growth-home-story lab pages. Every number below is read from a run
// recorded against production (src/data/runs, written by scripts/record-examples.mts) or from the
// benchmark record /benchmarks is built from, so the pages cannot drift from their proof.
import legal from '../../../data/runs/products/legal-agent.json';
import charge from '../../../data/runs/products/charge-per-turn.json';
import cap from '../../../data/runs/fleets/cancel-on-cap.json';
import resume from '../../../data/runs/sandboxes/stop-and-resume.json';
import bench from '../../../data/benchmarks/sandbox.json';

type Event = { atMs: number; kind: string; name?: string; durationMs?: number; result?: any; text?: string };
const calls = (events: Event[], name: string) => events.filter((e) => e.kind === 'call' && e.name === name);
const one = (events: Event[], name: string) => {
  const found = calls(events, name)[0];
  if (!found) throw new Error(`recorded run has no ${name} call`);
  return found;
};
const day = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

// A customer's machine: instances.ensure keyed by customer, then one agent turn polled to completion.
const ensure = one(legal.events as Event[], 'ensure');
const turns = calls(legal.events as Event[], 'turn');
const done = turns.at(-1)!;
if (done.result?.state !== 'completed') throw new Error('legal-agent run did not complete its turn');
const findings = String(done.result.text)
  .split('\n')
  .map((line) => line.match(/^- \*\*(.+?)\*\*/)?.[1])
  .filter((line): line is string => Boolean(line))
  .slice(0, 3);
export const machine = {
  runId: legal.run.id,
  recorded: day(legal.run.recordedAt),
  key: ensure.result.record.key as string,
  readyMs: ensure.durationMs!,
  turnStartMs: turns[0].atMs,
  turnEndMs: done.atMs + (done.durationMs ?? 0),
  findings,
};

// The price of one turn: the model cost the turn reports and the machine's charge so far.
const prompt = one(charge.events as Event[], 'prompt');
const modelLine = (charge.events as Event[]).find((e) => e.kind === 'stdout' && /model \$/.test(e.text ?? ''));
const modelUsd = Number(modelLine?.text?.match(/model \$([\d.]+)/)?.[1]);
const machineUsd = Number(one(charge.events as Event[], 'sandboxChargeUsd').result);
if (!Number.isFinite(modelUsd) || !Number.isFinite(machineUsd)) throw new Error('charge-per-turn run is missing its prices');
export const price = {
  runId: charge.run.id,
  recorded: day(charge.run.recordedAt),
  turnMs: prompt.durationMs!,
  answer: String(prompt.result.response).split('\n')[0],
  modelUsd,
  machineUsd,
  margin: 1.25, // the example's own markup line: invoice = machine charge x 1.25
};

// A fleet stopped at a cap: the spend read every five seconds, then fleet.cancel().
const spend = calls(cap.events as Event[], 'spend');
const cancel = one(cap.events as Event[], 'cancel');
export const fleet = {
  runId: cap.run.id,
  recorded: day(cap.run.recordedAt),
  softCapUsd: 0.2, // softCapUsd in src/examples/fleets/cancel-on-cap.mts
  budgetUsd: spend[0].result.capUsd as number, // budgetUsd the platform holds for the fleet
  points: spend.map((e) => ({ ms: e.atMs + (e.durationMs ?? 0), usd: e.result.spentUsd as number })),
  cancelMs: cancel.atMs,
  stoppedUsd: spend.at(-1)!.result.spentUsd as number,
  interrupted: cancel.result.interrupted as number,
  endMs: Math.max(...(cap.events as Event[]).map((e) => e.atMs + (e.durationMs ?? 0))),
};

// Work kept across a stop: write a file, stop, resume, read it back.
const stop = one(resume.events as Event[], 'stop');
const back = one(resume.events as Event[], 'resume');
const read = calls(resume.events as Event[], 'exec').at(-1)!;
export const kept = {
  runId: resume.run.id,
  recorded: day(resume.run.recordedAt),
  stopMs: stop.durationMs!,
  resumeMs: back.durationMs!,
  file: 'notes.md',
  text: String(read.result.stdout).trim(),
};

// The measured numbers the live home page leads with, from the same record as /benchmarks.
const row = (label: string) => {
  const found = bench.headline.find((h) => h.label === label);
  if (!found) throw new Error(`benchmark headline ${label} missing`);
  return found;
};
export const measured = {
  create: row('New sandbox'),
  reply: row('First agent reply'),
  resume: row('Resume'),
  samples: bench.window.samples,
  from: day(bench.window.from),
  to: day(bench.window.to),
};

export const seconds = (ms: number, digits = 1) => `${(ms / 1000).toFixed(digits)} s`;
export const usd = (value: number, digits = 4) => `$${value.toFixed(digits)}`;
export const clock = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

// The one action and its price rule. The rate is read from the served pricing API at build time.
export async function action() {
  const response = await fetch('https://sandbox.tangle.tools/v1/pricing/sandboxes');
  if (!response.ok) throw new Error(`Sandbox pricing returned ${response.status}`);
  const rate = (await response.json()).pools.general.minChargeHourUsd as number;
  return {
    href: 'https://sandbox.tangle.tools/dashboard/new',
    label: 'Create your account',
    rule: `From $${rate.toFixed(2)} an hour per machine, billed by the second.`,
  };
}
