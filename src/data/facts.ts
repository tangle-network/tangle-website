// Tangle's own numbers for the buying-question guides and the compare tables, all from records this site already
// trusts: the live Sandbox price list (read at build time, as /pricing reads it), the plans the identity service
// publishes (plans.mjs, checked before every deploy), the record /benchmarks draws, and the production cap test /pricing
// shows. A guide or table prints these values and never types a Tangle number of its own.
import { formatSpanDuration } from '@tangle-network/charts';
import { oneEach } from './benchmarks/measures.mjs';
import { recordDates, timing } from './benchmarks/timing.mjs';
import bench from './benchmarks/sandbox.json';
import cap from '../components/home/runs/cap-receipt.json';
import fleet from '../components/home/runs/fleet-12.json';
import { sandboxRates, standardHour } from '../components/home/price';
import { PLANS, planPrice } from './plans.mjs';
import { rateLabel } from './sandbox-hour.mjs';
import { fetchPlanLimits, payGoLimits } from './plan-limits.mjs';

// The same explanation accompanies the cap on pricing and in every sandbox comparison.
export const SANDBOX_CAP_BEHAVIOR = 'Set maxSpendUsd when you create a sandbox to cap its lifetime compute and Tangle Router model calls together. If a model call could exceed the cap, Tangle refuses it before it runs. Nothing past the cap is billed. At the cap, the sandbox stops and keeps its workspace.';
export const SANDBOX_SPEND_CAP = `${SANDBOX_CAP_BEHAVIOR} Reaching a key’s budget or running out of prepaid credit stops running sandboxes the same way.`;

export const PRICE_LIST = 'https://sandbox.tangle.tools/v1/pricing/sandboxes';

export const usd = (n: number, digits = 4) => `$${n.toFixed(digits)}`;
const date = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

const plan = (id: string) => {
  const p = PLANS.find((x) => x.id === id);
  if (!p) throw new Error(`facts: plans.mjs has no plan "${id}"`);
  return p;
};
function firstReply(agent: string) {
  const row = bench.panels.find((p) => p.title === 'First reply, from create')?.rows.find((r) => r.label === agent);
  if (!row || row.p50 == null) throw new Error(`facts: /benchmarks has no first reply from creation for ${agent}`);
  return row;
}
export const firstReplyTiming = (agent: string) => timing(firstReply(agent));
// From sandbox creation to the agent's first reply, with a stand-in for the model.
export const firstReplyMedian = (agent: string) => formatSpanDuration(firstReply(agent).p50);
const passed = (label: string) => {
  const r = bench.passed.find((p) => p.label === label);
  if (!r) throw new Error(`facts: /benchmarks has no pass rate "${label}"`);
  return r;
};

export async function tangleFacts() {
  const [rate, limits] = await Promise.all([sandboxRates(), fetchPlanLimits()]);
  const payGo = plan('free'), pro = plan('pro'), team = plan('enterprise');
  const created = bench.headline.find((h) => h.label === 'New sandbox');
  if (!created) throw new Error('facts: /benchmarks headline has no "New sandbox"');
  const suite = passed('Full suite'), createMatrix = passed('Create matrix');
  // A cell may have too few samples for the regional plot and still contribute to the headline.
  const regions = bench.window.cells;
  if (!regions.length) throw new Error('facts: /benchmarks window names no cells');
  const model = fleet.rows.reduce((s, r) => s + r.modelUsd, 0);
  const machine = fleet.rows.reduce((s, r) => s + r.machineUsd, 0);
  const pct = (r: { rate: number }) => `${Math.round(r.rate * 100)}%`;
  return {
    rate,
    limits,
    cpu: rateLabel(rate.cpuCoreHourUsd),
    memory: rateLabel(rate.memoryGBHourUsd),
    disk: rateLabel(rate.diskGBHourUsd),
    minimum: usd(rate.minChargeHourUsd, 2),
    standardHour: standardHour(rate),
    plans: {
      payGo: { ...payGoLimits(limits), price: planPrice(payGo) },
      pro: { name: pro.name, price: planPrice(pro), concurrency: pro.features[0], credit: planPrice({ monthlyPriceCents: pro.creditsPerMonth }) },
      team: { name: team.name, price: planPrice(team), concurrency: team.features[0], credit: planPrice({ monthlyPriceCents: team.creditsPerMonth }) },
    },
    bench: {
      window: recordDates(bench.window),
      passWindow: recordDates(bench.passed_window),
      create: `${timing(created)}, ${oneEach}`,
      replyModels: bench.reply_models.join(' and '),
      suite: { rate: pct(suite), passed: suite.passed.toLocaleString('en-US'), attempts: suite.attempts.toLocaleString('en-US') },
      createRate: {
        sentence: `${createMatrix.passed === createMatrix.attempts ? 'All' : `${createMatrix.passed.toLocaleString('en-US')} of`} ${createMatrix.attempts.toLocaleString('en-US')} runs of our create test passed`,
        passed: createMatrix.passed.toLocaleString('en-US'), attempts: createMatrix.attempts.toLocaleString('en-US'),
      },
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
      perCustomer: usd((machine + model) / fleet.rows.length, 4),
      ledger: fleet.ledgerSource,
    },
  };
}

export type TangleFacts = Awaited<ReturnType<typeof tangleFacts>>;
