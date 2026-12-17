import type { APIRoute } from 'astro';
import snapshot from '../../data/benchmarks/sandbox.json';

// The pass rates /benchmarks/ prints, in the facts feed's `published_pass_rates` shape, so agent-container's release check
// (scripts/release/published-benchmark-targets.mjs) compares what a reader of this page sees, and how old it is, with each
// suite's target. The feed alone cannot show that: on 16 Dec 2026 the feed had moved on while this page was 13 days old.
type Suite = { label: string; passed: number; attempts: number; rate: number; lower: number; upper: number; target?: number };
type Window = { from: string; to: string; target: number; runtime?: string };

const data = snapshot as unknown as { passed: Suite[]; passed_window?: Window; window: { from: string; to: string } };
const window: Window = data.passed_window ?? { from: data.window.from, to: data.window.to, target: 0.995 };
// A window pulled before it named its runtime counted Docker rows.
const runtime = window.runtime ?? 'docker';

export const GET: APIRoute = () => new Response(`${JSON.stringify({
  target: window.target,
  from: window.from,
  to: window.to,
  runtime,
  basis: `production ${runtime} rows as printed on https://tangle.tools/benchmarks/`,
  suites: data.passed.map(({ label, passed, attempts, rate, lower, upper, target = window.target }) => ({
    label, passed, attempts, rate, lower, upper, target, below_target: rate < target, proven: lower >= target,
  })),
})}\n`, {
  headers: {
    'Content-Type': 'application/json; charset=utf-8',
  },
});
