// The measured numbers on /guides/sandbox-per-customer-billing/ and in /customer-agents.json. All three runs were our own
// tests on production: twelve agents with a sandbox each, one key with a $1 budget, and two messages under one made-up
// customer ID. The twelve agents had no customers: the recording's "customer" is a row number.
import cap from '../components/home/runs/cap-receipt.json';
import support from './runs/products/support-thread.json';
import { RUN } from './parallel-run';

const day = (iso: string) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(iso));
const costs = RUN.rows.map((row) => row.machineUsd + row.modelUsd);
const answers = support.events.flatMap((event) => {
  const result = (event as { result?: { state?: string; text?: string } }).result;
  return event.kind === 'call' && result?.state === 'completed' && result.text ? [result.text] : [];
});
if (answers.length !== 2) throw new Error(`customer-agents: the recorded conversation has ${answers.length} answers, and the page speaks of two`);
if (cap.chargesAcceptedAfterCapCrossed !== 0) throw new Error('customer-agents: a charge was accepted past the budget, and the page says none was');

export const CUSTOMERS = {
  run: RUN,
  count: RUN.rows.length,
  leastUsd: Math.min(...costs),
  mostUsd: Math.max(...costs),
  averageUsd: costs.reduce((total, cost) => total + cost, 0) / costs.length,
  budget: { ...cap, day: day(cap.firedAt), modelId: 'openai/gpt-6.2-sol', model: 'GPT-6.2 Sol' },
  talk: { recordedAt: support.run.recordedAt, day: day(support.run.recordedAt), modelId: RUN.modelId, answers },
};
