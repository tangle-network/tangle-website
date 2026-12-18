// Tangle's column of the compare tables, built from facts.ts, and the Markdown form of any table.
// The rivals' columns are rival-facts.ts; a cell with a source links to the page it came from.
import { inlineText, mdCell, where } from './inline';
import type { TangleFacts } from './facts';
import { PRICE_LIST, SANDBOX_SPEND_CAP } from './facts';
import { ROUTER_BILLING, PROVIDER_KEY } from './router-billing.mjs';
import { NO_FREE_CREDIT } from './first-topup.mjs';
import { CHECKED, ROUTER_ROWS, SANDBOX_ROWS, type Cell, type RouterRow, type SandboxRow } from './rival-facts';

const PRICING = 'https://tangle.tools/pricing/';
const BENCHMARKS = 'https://tangle.tools/benchmarks/';
export const EGRESS_DOCS = 'https://sandbox.tangle.tools/docs/egress';
export const RUNTIME_DOCS = 'https://sandbox.tangle.tools/docs/sdk/typescript';
export const ROUTER_RECORD = 'https://tangle.tools/blog/openai-compatible-routers-for-agents/';

// Shared by the comparison and the untrusted-code guide.
export const BLOCKED_EGRESS = 'By default, `blocked` denies all outbound traffic, including requests to Tangle. With `allowControlPlane: true`, a blocked sandbox can reach only Tangle’s control plane, including Router and Hub.';
export const DEFAULT_EGRESS = 'Unless you or your team set a policy, a sandbox that runs only your code (`agent: false` or `bare: true`) gets `open` egress. A sandbox with an agent defaults to the platform’s `strict` allowlist.';

export function tangleSandboxCells(f: TangleFacts): Record<SandboxRow, Cell> {
  const { plans } = f;
  return {
    cpu: { v: `${f.cpu}, billed by the second; a sandbox never bills below ${f.minimum} an hour`, src: PRICE_LIST },
    memory: { v: `${f.memory} per GB-hour; disk ${f.disk} per GB-hour; nothing while stopped`, src: PRICE_LIST },
    plan: { v: `${plans.payGo.name} ${plans.payGo.price}; ${plans.pro.name} ${plans.pro.price} and ${plans.team.name} ${plans.team.price} a month, each including that much usage credit`, src: PRICING },
    // The amount is the rate card's firstTopupMinUsd, so the cell links there.
    credit: { v: NO_FREE_CREDIT.replace(/^No\./, 'None.'), src: PRICE_LIST },
    concurrency: { v: `${plans.payGo.name}: ${plans.payGo.concurrency.replace(/ concurrent sandbox$/, '')} at a time; ${plans.pro.name} and ${plans.team.name}: more than one at a time`, src: PRICING },
    session: { v: 'You set it per sandbox (`maxLifetimeSeconds`, `idleTimeoutSeconds`); a stopped sandbox keeps its files and resumes', src: 'https://docs.tangle.tools/sandbox/cost' },
    isolation: { v: 'Firecracker microVM by default, with Docker as the fallback; name `runtime: "firecracker"` to rule the fallback out', src: RUNTIME_DOCS },
    egress: { v: `${DEFAULT_EGRESS} ${BLOCKED_EGRESS}`, src: EGRESS_DOCS },
    cap: { v: `${SANDBOX_SPEND_CAP} You can also budget a fleet.`, src: PRICING },
    regions: { v: f.bench.regions.join(' and '), src: BENCHMARKS },
    byoc: { v: 'Not available; on-premises hosting is planned', src: 'https://tangle.tools/llms.txt' },
    bench: {
      v: `Sandbox creation had ${f.bench.create} (${f.bench.window}). ` +
        `The full suite passed ${f.bench.suite.rate} of runs (${f.bench.passWindow}).`,
      src: BENCHMARKS,
    },
  };
}

export function tangleRouterCells(f: TangleFacts): Record<RouterRow, Cell> {
  const { plans } = f;
  return {
    price: { v: `${ROUTER_BILLING} ${PROVIDER_KEY}`, src: 'https://router.tangle.tools/docs/quickstart' },
    plan: { v: `None for the Router; calls draw on the Tangle balance (${plans.payGo.name} ${plans.payGo.price}, ${plans.pro.name} ${plans.pro.price}, ${plans.team.name} ${plans.team.price} a month)`, src: PRICING },
    credit: { v: 'None', src: 'https://router.tangle.tools/llms.txt' },
    cost: { v: '`usage.cost` in every response whose charge is exact, streamed or not, also in the `X-Tangle-Cost-USD` header on a non-streamed answer', src: ROUTER_RECORD },
    api: { v: 'Yes: `/v1/chat/completions`, plus `/v1/messages` (Anthropic) and `/v1/responses` (OpenAI Responses)', src: 'https://router.tangle.tools/openapi.json' },
    cap: { v: `Dollar budget per key; each call reserves its worst-case cost first, so calls sent together cannot overshoot; refused with 402 at the cap (${f.cap.over} over in the ${f.cap.when} test)`, src: PRICING },
    hosting: { v: 'Managed; on-premises hosting is planned, not available', src: 'https://tangle.tools/llms.txt' },
    data: { v: '`provider.zdr: true` sends a request only to zero-retention providers, and fails when none qualifies', src: ROUTER_RECORD },
  };
}

export interface Column<R extends string> { name: string; cells: Record<R, Cell> }

/** A table as Markdown: one row per fact, one column per provider, each cell's source linked after it. */
export function tableMarkdown<R extends string>(rows: readonly (readonly [R, string])[], columns: Column<R>[], { linkRivals = true } = {}): string {
  const cell = (c: Cell, first: boolean) => mdCell(c.src && (first || linkRivals) ? `${c.v} ([${where(c.src)}](${c.src}))` : c.v);
  return [
    `| | ${columns.map((c) => mdCell(c.name)).join(' | ')} |`,
    `|---|${columns.map(() => '---').join('|')}|`,
    ...rows.map(([id, label]) => `| ${mdCell(label)} | ${columns.map((c, i) => cell(c.cells[id], i === 0)).join(' | ')} |`),
  ].join('\n');
}

export const checkedLine = `Rival figures were read from each rival’s own pricing page or docs on ${CHECKED}; “Not published” means we could not find it there. Tangle figures come from the live price list, the published plans and tangle.tools/benchmarks.`;
export { SANDBOX_ROWS, ROUTER_ROWS, CHECKED, inlineText };
