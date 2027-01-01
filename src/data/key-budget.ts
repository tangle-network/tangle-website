// The measured numbers on /guides/openai-compatible-router-per-request-cost/ and in /key-budget.json: one key with a $1
// budget on production, 50 model calls sent together and ten sandboxes. The customer guide shows the same test.
import cap from '../components/home/runs/cap-receipt.json';
import run from '../components/home/runs/cap-run.json';

if (cap.chargesAcceptedAfterCapCrossed !== 0 || cap.overshootUsd !== 0) throw new Error('key-budget: a charge was accepted past the budget, and the pages say none was');
if (run.firedAt !== cap.firedAt || run.requests.length !== cap.modelCalls) throw new Error('key-budget: the request log and the receipt are not of the same test');
const refused = run.requests.filter(({ state }) => state === 'refused');
if (refused.length !== cap.outcomes['model:402:key_budget_exhausted'] || refused.some(({ usd }) => usd !== 0)) throw new Error('key-budget: the pages say every refused call got the same code and cost nothing');

export const KEY_BUDGET = {
  ...cap,
  day: new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(cap.firedAt)),
  modelId: run.model,
  model: 'GPT-6.2 Sol',
  answered: cap.outcomes['model:200'],
  refused: refused.length,
  /** Seconds between the first call sent and the last, rounded up to a tenth. */
  sentWithin: Math.ceil(Math.max(...run.requests.map(({ startMs }) => startMs)) / 100) / 10,
};

/** One call in our published test of the Router: what it cost, and for how many tokens. */
export const ONE_CALL = { usd: 0.000135778, inputTokens: 38, outputTokens: 62, modelId: 'deepseek/deepseek-v4.1-flash', model: 'DeepSeek V4.1 Flash' };
