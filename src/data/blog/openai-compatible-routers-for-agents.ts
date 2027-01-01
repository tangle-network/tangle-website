// The figure in /blog/openai-compatible-routers-for-agents: worked arithmetic from the OpenAI Node SDK's documented
// retry default.
import { metricBars, type Figure, type Refusal } from './bars';

type Provenance = { status: 'measured' | 'illustrative'; period: string; unit: string; source: { label: string; href: string }; method: string };

const provenance = (figure: Figure | Refusal, n: number, p: Provenance) =>
  'refused' in figure
    ? figure
    : { ...figure, status: p.status, period: p.period, unit: p.unit, note: { ...figure.note, method: p.method },
        sources: [{ label: 'Measurement notes', href: `#note-${n}` }, p.source] };

/** HTTP calls the router receives for one agent step that keeps failing with a retryable error. */
export const retries = provenance(metricBars([
  { id: 'both-retry', label: 'Agent retries twice, SDK default', value: 9, detail: '3 agent attempts × 3 SDK attempts' },
  { id: 'agent-only', label: 'Agent retries twice, SDK maxRetries 0', value: 3, detail: '3 agent attempts × 1' },
  { id: 'sdk-only', label: 'Agent does not retry, SDK default', value: 3, detail: '1 × 3 SDK attempts' },
], { measure: 'calls to the router for one failing step', unit: '', domain: [0, 10], formatValue: String, width: 720, id: 'router-retries-multiply' }), 1, {
  status: 'illustrative',
  period: 'as documented on 17 Nov 2026',
  unit: 'HTTP calls to the router',
  source: { label: 'openai-node: Retries', href: 'https://github.com/openai/openai-node#retries' },
  method: 'Worked arithmetic, not a measurement. The OpenAI Node SDK retries connection errors, 408, 409, 429 and 5xx responses ' +
    '2 times by default (3 attempts). ' +
    'An agent loop that retries a step twice makes 3 attempts. Each bar multiplies the two. A 4xx other than 408, 409 and 429 is not retried by the SDK. ' +
    'Each call can also walk the router\'s fallback list, so attempts reaching model providers can exceed the bar.',
});

export const routerFigures = [retries];
