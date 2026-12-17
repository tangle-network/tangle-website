// Tangle's own numbers for the buying-question guides and the compare tables, all from records this site already
// trusts: the live Sandbox price list (read at build time, as /pricing reads it), the plans the identity service
// publishes (plans.mjs, checked before every deploy), the record /benchmarks draws, and the production cap test /pricing
// shows. A guide or table prints these values and never types a Tangle number of its own.
import { formatSpanDuration as span } from '@tangle-network/charts';
import bench from './benchmarks/sandbox.json';
import cap from '../components/home/runs/cap-receipt.json';
import fleet from '../components/home/runs/fleet-12.json';
import { PLANS, planPrice } from './plans.mjs';

// The same explanation accompanies the cap on pricing and in every sandbox comparison.
export const SANDBOX_SPEND_CAP = 'Set maxSpendUsd when you create a sandbox to cap its lifetime compute and Tangle Router model calls together. If a model call could exceed the cap, Tangle refuses it before it runs. Nothing past the cap is billed. At the cap, the sandbox stops, usually within 2 to 4 minutes, and keeps its workspace. Reaching a key’s budget or running out of prepaid credit stops running sandboxes the same way.';

export const PRICE_LIST = 'https://sandbox.tangle.tools/v1/pricing/sandboxes';

interface Pool { cpuCoreHourUsd: number; memoryGBHourUsd: number; diskGBHourUsd: number; minChargeHourUsd: number }
let pool: Promise<Pool> | undefined;
function generalPool() {
  pool ??= fetch(PRICE_LIST).then(async (res) => {
    if (!res.ok) throw new Error(`Sandbox pricing returned ${res.status}`);
    return (await res.json()).pools.general as Pool;
  });
  return pool;
}

export const usd = (n: number, digits = 4) => `$${n.toFixed(digits)}`;
/** A sub-cent hourly rate in dollars to three significant digits, with no padded zeros: 0.0104454 is "$0.0104", 0.00070 is "$0.0007". */
const rateUsd = (n: number) => `$${Number(n.toPrecision(3))}`;
const date = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

const plan = (id: string) => {
  const p = PLANS.find((x) => x.id === id);
  if (!p) throw new Error(`facts: plans.mjs has no plan "${id}"`);
  return p;
};
const row = (title: string, label: string) => {
  const r = bench.panels.find((p) => p.title === title)?.rows.find((x) => x.label === label);
  if (!r || r.p50 == null || r.p95 == null) throw new Error(`facts: /benchmarks has no "${title}" row "${label}"`);
  return r as { label: string; p50: number; p95: number; n: number };
};
const passed = (label: string) => {
  const r = bench.passed.find((p) => p.label === label);
  if (!r) throw new Error(`facts: /benchmarks has no pass rate "${label}"`);
  return r;
};

export async function tangleFacts() {
  const rate = await generalPool();
  const twoByFour = 2 * rate.cpuCoreHourUsd + 4 * rate.memoryGBHourUsd;
  const payGo = plan('free'), pro = plan('pro'), team = plan('enterprise');
  const created = bench.headline.find((h) => h.label === 'New sandbox');
  if (!created) throw new Error('facts: /benchmarks headline has no "New sandbox"');
  const suite = passed('Full suite'), createMatrix = passed('Create matrix');
  const regions = bench.panels.find((p) => p.title === 'By region')?.rows.filter((r) => r.label.startsWith('Create, ')).map((r) => r.label.slice(8)) ?? [];
  if (!regions.length) throw new Error('facts: /benchmarks has no "By region" create rows');
  const model = fleet.rows.reduce((s, r) => s + r.modelUsd, 0);
  const machine = fleet.rows.reduce((s, r) => s + r.machineUsd, 0);
  const pct = (r: { rate: number }) => `${Math.round(r.rate * 100)}%`;
  return {
    rate,
    cpu: rateUsd(rate.cpuCoreHourUsd),
    memory: rateUsd(rate.memoryGBHourUsd),
    disk: rateUsd(rate.diskGBHourUsd),
    minimum: usd(rate.minChargeHourUsd, 2),
    twoByFourHour: usd(twoByFour),
    twoByFour,
    plans: {
      payGo: { name: payGo.name, price: planPrice(payGo), concurrency: payGo.features[0] },
      pro: { name: pro.name, price: planPrice(pro), concurrency: pro.features[0], credit: planPrice({ monthlyPriceCents: pro.creditsPerMonth }) },
      team: { name: team.name, price: planPrice(team), concurrency: team.features[0], credit: planPrice({ monthlyPriceCents: team.creditsPerMonth }) },
    },
    bench: {
      window: `${bench.window.from.slice(0, 10)} to ${bench.window.to.slice(0, 10)}`,
      samples: bench.window.samples.toLocaleString('en-US'),
      create: { p50: span(created.p50), p95: span(created.p95) },
      claude: (() => { const r = row('First reply, from create', 'Claude Code'); return { p50: span(r.p50), p95: span(r.p95), n: r.n }; })(),
      codex: (() => { const r = row('First reply, from create', 'Codex'); return { p50: span(r.p50), p95: span(r.p95), n: r.n }; })(),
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
