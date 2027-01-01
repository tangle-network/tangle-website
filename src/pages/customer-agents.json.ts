// /customer-agents.json: the numbers on /guides/sandbox-per-customer-billing/ as plain data, at an address that stays.
import type { APIRoute } from 'astro';
import { CUSTOMERS } from '../data/customer-agents';

const { run, budget, talk } = CUSTOMERS;
const usd = (value: number) => Number(value.toFixed(6));

export const GET: APIRoute = ({ site }) => Response.json({
  title: 'Running AI agents for your users on Tangle: one sandbox, one budget and one bill for each customer',
  page: new URL('/guides/sandbox-per-customer-billing/', site).href,
  published_by: 'Tangle, which sells these sandboxes',
  quote: 'Free to quote and reuse. Please link to the page.',
  method: 'Three separate tests of our own on production. Amounts are lines of the billing record, read after the test. The customer ID in the conversation is made up.',
  twelve_agents: {
    recorded_at: run.recordedAt,
    model: run.modelId,
    agents: CUSTOMERS.count,
    sandboxes: CUSTOMERS.count,
    total_seconds: run.seconds,
    sandboxes_usd: usd(run.machineUsd),
    model_usd: usd(run.modelUsd),
    per_sandbox_usd: { least: usd(CUSTOMERS.leastUsd), average: usd(CUSTOMERS.averageUsd), most: usd(CUSTOMERS.mostUsd) },
  },
  one_budget: {
    fired_at: budget.firedAt,
    model: budget.modelId,
    budget_usd: budget.capUsd,
    keys: 1,
    sandboxes: budget.machines,
    model_calls_sent: budget.modelCalls,
    model_calls_charged: budget.outcomes['model:200'],
    model_calls_refused: budget.outcomes['model:402:key_budget_exhausted'],
    charged_usd: budget.chargedUsd,
    over_budget_usd: budget.overshootUsd,
  },
  one_conversation: {
    recorded_at: talk.recordedAt,
    model: talk.modelId,
    messages: ['Order 4821, the red Marin bike, arrived without pedals.', 'Remind me: which order was that and what was missing?'],
    answers: talk.answers,
  },
});
