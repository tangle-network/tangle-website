// Tangle's own numbers for the buying-question guides and the compare tables, all from records this site already
// trusts: the live Sandbox price list (read at build time, as /pricing reads it), the plans the identity service
// publishes (plans.mjs, checked before every deploy), the record /benchmarks draws, and the production cap test /pricing
// shows. A guide or table prints these values and never types a Tangle number of its own.
import { formatSpanDuration as span } from '@tangle-network/charts';
import bench from './benchmarks/sandbox.json';
import cap from '../components/home/runs/cap-receipt.json';
import fleet from '../components/home/runs/fleet-12.json';
import { sandboxRates, standardHour } from '../components/home/price';
import { PLANS, planPrice } from './plans.mjs';

// The same explanation accompanies the cap on pricing and in every sandbox comparison.
export const SANDBOX_CAP_BEHAVIOR = 'Set maxSpendUsd when you create a sandbox to cap its lifetime compute and Tangle Router model calls together. If a model call could exceed the cap, Tangle refuses it before it runs. Nothing past the cap is billed. At the cap, the sandbox stops, usually within 2 to 4 minutes, and keeps its workspace.';
export const SANDBOX_SPEND_CAP = `${SANDBOX_CAP_BEHAVIOR} Reaching a key’s budget or running out of prepaid credit stops running sandboxes the same way.`;

export const PRICE_LIST = 'https://sandbox.tangle.tools/v1/pricing/sandboxes';

export const usd = (n: number, digits = 4) => `$${n.toFixed(digits)}`;
/** A sub-cent hourly rate in dollars to three significant digits, with no padded zeros: 0.0104454 is "$0.0104", 0.00070 is "$0.0007". */
const rateUsd = (n: number) => `$${Number(n.toPrecision(3))}`;
const date = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

const plan = (id: string) => {
  const p = PLANS.find((x) => x.id === id);
  if (!p) throw new Error(`facts: plans.mjs has no plan "${id}"`);
  return p;
};
type Tailed = { p50: number; p95: number | null; max: number; n: number };
const row = (title: string, label: string) => {
  const r = (bench.panels as unknown as { title: string; rows: (Tailed & { label: string })[] }[]).find((p) => p.title === title)?.rows.find((x) => x.label === label);
  if (!r || r.p50 == null || r.max == null) throw new Error(`facts: /benchmarks has no "${title}" row "${label}"`);
  return r;
};
// The slow end as /benchmarks prints it: under 20 samples a nearest-rank p95 is the slowest sample, so it is the max.
const tail = (r: Tailed) => (r.p95 != null ? `${span(r.p95)} at p95` : `a max of ${span(r.max)}`);
const stamp = (iso: string) => iso.slice(0, 10);
const passed = (label: string) => {
  const r = bench.passed.find((p) => p.label === label);
  if (!r) throw new Error(`facts: /benchmarks has no pass rate "${label}"`);
  return r;
};

export async function tangleFacts() {
  const rate = await sandboxRates();
  const payGo = plan('free'), pro = plan('pro'), team = plan('enterprise');
  const created = bench.headline.find((h) => h.label === 'New sandbox');
  if (!created) throw new Error('facts: /benchmarks headline has no "New sandbox"');
  const suite = passed('Full suite'), createMatrix = passed('Create matrix');
  // The cells the window's runs measured; the By region chart leaves out a cell's row under 10 samples, not the cell.
  const regions = bench.window.cells ?? [];
  if (!regions.length) throw new Error('facts: /benchmarks window names no cells');
  const model = fleet.rows.reduce((s, r) => s + r.modelUsd, 0);
  const machine = fleet.rows.reduce((s, r) => s + r.machineUsd, 0);
  const pct = (r: { rate: number }) => `${Math.round(r.rate * 100)}%`;
  return {
    rate,
    cpu: rateUsd(rate.cpuCoreHourUsd),
    memory: rateUsd(rate.memoryGBHourUsd),
    disk: rateUsd(rate.diskGBHourUsd),
    minimum: usd(rate.minChargeHourUsd, 2),
    standardHour: standardHour(rate),
    plans: {
      payGo: { name: payGo.name, price: planPrice(payGo), concurrency: payGo.features[0] },
      pro: { name: pro.name, price: planPrice(pro), concurrency: pro.features[0], credit: planPrice({ monthlyPriceCents: pro.creditsPerMonth }) },
      team: { name: team.name, price: planPrice(team), concurrency: team.features[0], credit: planPrice({ monthlyPriceCents: team.creditsPerMonth }) },
    },
    bench: {
      // The first and last measurement, not the seven-day window they were drawn from.
      window: `${stamp(bench.window.first)} to ${stamp(bench.window.to)}`,
      samples: bench.window.samples.toLocaleString('en-US'),
      create: { p50: span(created.p50), tail: tail(created) },
      claude: (() => { const r = row('First reply, from create', 'Claude Code'); return { p50: span(r.p50), tail: tail(r), n: r.n }; })(),
      codex: (() => { const r = row('First reply, from create', 'Codex'); return { p50: span(r.p50), tail: tail(r), n: r.n }; })(),
      suite: { rate: pct(suite), passed: suite.passed.toLocaleString('en-US'), attempts: suite.attempts.toLocaleString('en-US') },
      createRate: { rate: `${(createMatrix.rate * 100).toFixed(1)}%`, passed: createMatrix.passed.toLocaleString('en-US'), attempts: createMatrix.attempts.toLocaleString('en-US') },
      regions,
    },
    cap: {
      when: date(cap.firedAt),
      cap: usd(cap.capUsd, 2),
      calls: cap.modelCalls,
      machines: cap.machines,
      stopped: cap.machinesStopped,
      charged: usd(cap.chargedUsd, 6),
      over: usd(cap.overshootUsd, 2),
    },
    fleet: {
      when: date(fleet.recordedAt),
      customers: fleet.rows.length,
      machine: usd(machine, 4),
      model: usd(model, 3),
      perMachine: usd(machine / fleet.rows.length, 5),
      ledger: fleet.ledgerSource,
    },
  };
}

export type TangleFacts = Awaited<ReturnType<typeof tangleFacts>>;
