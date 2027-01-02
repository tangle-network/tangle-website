// /key-budget.json: the numbers on /guides/openai-compatible-router-per-request-cost/ as plain data, at an address that stays.
import type { APIRoute } from 'astro';
import { KEY_BUDGET as test, ONE_CALL } from '../data/key-budget';
import { ROUTER_RECORD } from '../data/compare-table';

export const GET: APIRoute = ({ site }) => Response.json({
  title: 'A dollar budget on one API key, tested with 50 model calls sent together',
  page: new URL('/guides/openai-compatible-router-per-request-cost/', site).href,
  published_by: 'Tangle, which runs Tangle Router',
  quote: 'Free to quote and reuse. Please link to the page.',
  method: 'One test of our own on production: one key with a budget for its whole life, model calls sent together, and sandboxes on the same key. Amounts are lines of the billing record, read after the test.',
  budget_test: {
    fired_at: test.firedAt,
    model: test.modelId,
    keys: 1,
    budget_usd: test.capUsd,
    charged_usd: test.chargedUsd,
    over_budget_usd: test.overshootUsd,
    model_calls_sent: test.modelCalls,
    sent_within_seconds: test.sentWithin,
    model_calls_answered: test.answered,
    model_calls_refused: test.refused,
    refusal: { http_status: 402, code: 'key_budget_exhausted', charged_usd: 0 },
    model_calls_usd: test.byType.inference.usd,
    sandboxes: test.machines,
    sandboxes_usd: test.byType.compute.usd,
  },
  one_call: {
    model: ONE_CALL.modelId,
    input_tokens: ONE_CALL.inputTokens,
    output_tokens: ONE_CALL.outputTokens,
    charged_usd: ONE_CALL.usd,
    source: ROUTER_RECORD,
  },
});
