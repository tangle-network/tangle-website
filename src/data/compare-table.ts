// Tangle's column of the compare tables, built from facts.ts, and the Markdown form of any table.
// The rivals' columns are rival-facts.ts; a cell with a source links to the page it came from.
import { inlineText, mdCell, where } from './inline';
import type { TangleFacts } from './facts';
import { PRICE_LIST } from './facts';
import { NO_FREE_CREDIT } from './first-topup.mjs';
import { CHECKED, ROUTER_ROWS, SANDBOX_ROWS, type Cell, type RouterRow, type SandboxRow } from './rival-facts';

const PRICING = 'https://tangle.tools/pricing/';
const BENCHMARKS = 'https://tangle.tools/benchmarks/';
export const EGRESS_DOCS = 'https://docs.tangle.tools/sandbox/egress';
export const RUNTIME_DOCS = 'https://sandbox.tangle.tools/docs/sdk/typescript';
export const ROUTER_RECORD = 'https://tangle.tools/blog/openai-compatible-routers-for-agents/';

// Exactly as the product states these facts today; see the egress docs for every host a blocked sandbox still reaches.
export const BLOCKED_STILL_REACHES = 'Router inference (capped at $25 on the owner) and the owner’s connected Hub accounts';

export function tangleSandboxCells(f: TangleFacts): Record<SandboxRow, Cell> {
  const { plans } = f;
  return {
    cpu: { v: `${f.cpu}, billed by the second; a sandbox never bills below ${f.minimum} an hour`, src: PRICE_LIST },
    memory: { v: `${f.memory} per GB-hour; disk ${f.disk} per GB-hour; nothing while stopped`, src: PRICE_LIST },
    plan: { v: `${plans.payGo.name} ${plans.payGo.price}; ${plans.pro.name} ${plans.pro.price} and ${plans.team.name} ${plans.team.price} a month, each including that much usage credit`, src: PRICING },
    // The amount is the rate card's firstTopupMinUsd, so the cell links there.
    credit: { v: NO_FREE_CREDIT.replace(/^No\./, 'None.'), src: PRICE_LIST },
    concurrency: { v: `${plans.payGo.name}: ${plans.payGo.concurrency.replace(/ concurrent sandbox$/, '')} at a time; ${plans.pro.name} and ${plans.team.name}: ${plans.pro.concurrency.replace(/ sandboxes$/, '').toLowerCase()}`, src: PRICING },
    session: { v: 'You set it per sandbox (`maxLifetimeSeconds`, `idleTimeoutSeconds`); a stopped sandbox keeps its files and resumes', src: 'https://docs.tangle.tools/sandbox/cost' },
    isolation: { v: 'Firecracker microVM by default, with Docker as the fallback; name `runtime: "firecracker"` to rule the fallback out', src: RUNTIME_DOCS },
    egress: { v: `A default allowlist: package registries, GitHub, GitLab, Bitbucket, container registries and model endpoints. Open, strict and blocked on request; blocked still reaches ${BLOCKED_STILL_REACHES}`, src: EGRESS_DOCS },
    cap: { v: `Dollar budget per key or per fleet; a charge past it is refused, and a running sandbox stops when its next charge is refused. Production test, ${f.cap.when}: ${f.cap.cap} cap, ${f.cap.calls} model calls and ${f.cap.machines} sandboxes at once, ${f.cap.over} over, ${f.cap.stopped} of ${f.cap.machines} sandboxes stopped`, src: PRICING },
    regions: { v: f.bench.regions.join(' and '), src: BENCHMARKS },
    byoc: { v: 'Not available; on-premises hosting is planned', src: 'https://tangle.tools/llms.txt' },
    bench: { v: `New sandbox ${f.bench.create.p50} at p50 and ${f.bench.create.p95} at p95; the full test suite passed ${f.bench.suite.rate} (${f.bench.window})`, src: BENCHMARKS },
  };
}

export function tangleRouterCells(f: TangleFacts): Record<RouterRow, Cell> {
  const { plans } = f;
  return {
    price: { v: 'Each model’s listed per-token price, public at router.tangle.tools/models', src: 'https://router.tangle.tools/models' },
    plan: { v: `None for the Router; calls draw on the Tangle balance (${plans.payGo.name} ${plans.payGo.price}, ${plans.pro.name} ${plans.pro.price}, ${plans.team.name} ${plans.team.price} a month)`, src: PRICING },
    credit: { v: 'None', src: 'https://router.tangle.tools/llms.txt' },
    cost: { v: '`usage.cost` in every response whose charge is exact, streamed or not, also in the `X-Tangle-Cost-USD` header on a non-streamed answer; `x-tangle-price-input` and `x-tangle-price-output` on every response', src: ROUTER_RECORD },
    api: { v: 'Yes: `/v1/chat/completions`, plus `/v1/messages` (Anthropic) and `/v1/responses` (OpenAI Responses)', src: 'https://router.tangle.tools/openapi.json' },
    cap: { v: `Dollar budget per key; each call reserves its worst-case cost first, so calls sent together cannot overshoot; refused with 402 at the cap (${f.cap.over} over in the ${f.cap.when} test)`, src: PRICING },
    hosting: { v: 'Managed; on-premises hosting is planned, not available', src: 'https://tangle.tools/llms.txt' },
    data: { v: '`provider.zdr: true` sends a request only to zero-retention providers, and fails when none qualifies', src: ROUTER_RECORD },
  };
}

export interface Column<R extends string> { name: string; cells: Record<R, Cell> }

/** A table as Markdown: one row per fact, one column per provider, each cell's source linked after it. */
export function tableMarkdown<R extends string>(rows: readonly (readonly [R, string])[], columns: Column<R>[]): string {
  const cell = (c: Cell) => mdCell(c.src ? `${c.v} ([${where(c.src)}](${c.src}))` : c.v);
  return [
    `| | ${columns.map((c) => mdCell(c.name)).join(' | ')} |`,
    `|---|${columns.map(() => '---').join('|')}|`,
    ...rows.map(([id, label]) => `| ${mdCell(label)} | ${columns.map((c) => cell(c.cells[id])).join(' | ')} |`),
  ].join('\n');
}

export const checkedLine = `Rival figures were read from each rival’s own pricing page or docs on ${CHECKED}; “Not published” means we could not find it there. Tangle figures come from the live price list, the published plans and tangle.tools/benchmarks.`;
export { SANDBOX_ROWS, ROUTER_ROWS, CHECKED, inlineText };
