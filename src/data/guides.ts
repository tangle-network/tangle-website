// One page per question, each served at /guides/<slug>/ and as /guides/<slug>.md.
// The HTML and Markdown copies share the same rate card, examples and limits.
import { inlineText, mdCell } from './inline';
import { startNowMarkdown, startNowTag } from './start-now.mjs';
import { MODEL_BILLING, STANDARD, STANDARD_LABEL } from '../components/home/price';
import { dependencies } from '../../scripts/examples-typecheck/package.json';
import sandboxUntrusted from '../../scripts/examples-typecheck/guides/sandbox-untrusted.mts?raw';
import continueSession from '../../scripts/examples-typecheck/guides/continue-session.mts?raw';
import sandboxUntrustedPy from '../../scripts/examples-typecheck/guides/sandbox-untrusted.py?raw';
import { runCeiling, LIMITS_URL } from './plan-limits.mjs';
import { stoppedCompute, stoppedFiles, stoppedGpu } from './billing';
import { firstReplyTiming, tangleFacts, usd, PRICE_LIST, SANDBOX_CAP_BEHAVIOR, type TangleFacts } from './facts';
import { DEFAULT_EGRESS, BLOCKED_EGRESS, EGRESS_DOCS, ROUTER_RECORD, RUNTIME_DOCS, ROUTER_ROWS, tableMarkdown, tangleRouterCells } from './compare-table';
import { PROVIDER_KEY } from './router-billing.mjs';
import { formatUsdCents } from './plans.mjs';
import { FIRST_TOPUP_MIN_USD, NO_FREE_CREDIT } from './first-topup.mjs';

export type Block =
  | { h2: string }
  | { p: string }
  | { list: string[] }
  | { table: { head: string[]; rows: string[][] } }
  | { md: string; html: 'router-table' };

export interface Guide {
  slug: string;
  /** The question as a buyer types it; the page's H1. */
  title: string;
  /** The answer, first. Inline marks allowed. */
  answer: string;
  /** `python` is the same task in the Python SDK; the page offers it beside the TypeScript. */
  code: { lang: 'ts' | 'bash'; text: string; setup?: string[]; note: string; python?: { text: string; setup: string } };
  boundary?: [string, string][];
  blocks: Block[];
  faq: { q: string; a: string }[];
}

export const GUIDE_SLUGS = [
  'claude-code-codex-cloud-spend-cap',
  'sandbox-for-untrusted-ai-code',
  'cheapest-sandbox-per-vcpu-hour',
  'sandbox-per-customer-billing',
  'openai-compatible-router-per-request-cost',
] as const;

const CAP_DETAILS = `${SANDBOX_CAP_BEHAVIOR} A key budget and an empty paid balance stop running sandboxes the same way.`;
const PRICING = '/pricing/';
const BENCH = '/benchmarks/';
const src = (label: string, url?: string) => (url ? `[${label}](${url})` : label);

function longJobs(f: TangleFacts): Guide {
  const { limits } = f;
  const times = limits.map((plan) => runCeiling(plan.maxAgentRunSeconds));
  const unlimited = times.every((t) => t === null);
  const runLimit = new Set(times).size === 1
    ? times[0] ?? 'no time limit'
    : limits.map((plan, i) => `${times[i] ?? 'no time limit'} on ${plan.name}`).join(', ');
  const sessions = 'https://docs.tangle.tools/sandbox/sessions';
  return {
    slug: GUIDE_SLUGS[0],
    title: 'Run Claude Code or Codex in the cloud with a spending cap',
    answer: [
      unlimited ? 'One coding-agent run has no time limit: your dollar cap decides when it stops. For long work, give the agent one task at a time in the same session.' : `One coding-agent run lasts until it finishes or hits your dollar cap, with a platform ceiling of ${runLimit}. For longer work, give the agent one task at a time in the same session.`,
      'A key budget covers compute and Tangle Router calls across all sandboxes using that key. To cap one sandbox, set `maxSpendUsd` when you create it.',
    ].join(' '),
    code: {
      lang: 'ts',
      setup: [
        'Sign in to the [CLI](https://docs.tangle.tools/sandbox/cli/account) with an API key. Create a key with a $10 budget for both runs.',
        '`tangle keys create coding --product sandbox --budget-usd 10`',
        'Set `TANGLE_API_KEY` to the new key.',
      ],
      note: 'Save the sandbox ID. The example stops the sandbox after the last step or on error so you can resume it later.',
      text: continueSession.trim(),
    },
    blocks: [
      { h2: 'Continue a longer task' },
      { p: [
        'Ask the agent to save its plan in `PLAN.md`. Reuse the same `sessionId` so the next run has the files and conversation it needs to fix the tests.',
        `Wait for one turn to finish before starting the next. See how to ${src('continue a conversation', sessions + '#continue-a-conversation')}.`,
      ].join(' ') },
      { p: [
        `A ${src('coding-agent run', 'https://docs.tangle.tools/sandbox/limits#coding-agent-runs')} defaults to one hour.`,
        unlimited ? 'Set `ttlMs` to request more time. The sandbox has its own lifetime, set with `maxLifetimeSeconds`.' : `Set \`ttlMs\` to request more time, up to ${runLimit}. The sandbox has its own lifetime, set with \`maxLifetimeSeconds\`.`,
        'A blocking `prompt()` waits up to one hour. With `dispatchPrompt()`, you can save the sandbox ID and execution ID and collect the result from another process.',
      ].join(' ') },
      { p: [
        `To ${src('continue after a stop', sessions + '#continue-after-a-stop')}, call \`client.get(sandboxId)\` and check that the sandbox still exists.`,
        'Call `box.resume()` and pass the same backend and `sessionId` with the next prompt.',
        stoppedFiles,
      ].join(' ') },
      { h2: 'What an hour costs' },
      {
        table: {
          head: ['Item', 'Amount', 'Source'],
          rows: [
            [STANDARD_LABEL, `${usd(f.standardHour)} an hour on shared cores, including disk`, src('pricing', PRICING)],
            ['CPU', `${f.cpu} per vCPU-hour`, src('live price list', PRICE_LIST)],
            ['Memory', `${f.memory} per GiB-hour`, src('billing formula', 'https://sandbox.tangle.tools/docs/cost')],
            ['Disk', `${f.disk} per GB-hour`, src('live price list', PRICE_LIST)],
            ['Minimum', `${f.minimum} an hour per running sandbox, billed by the second`, src('pricing', PRICING)],
            ['Stopped sandbox', `${stoppedCompute} ${stoppedGpu}`, src('billing', PRICING + '#questions')],
            ['Model calls', MODEL_BILLING, src('Router prices', 'https://router.tangle.tools/pricing')],
          ],
        },
      },
      { h2: 'What happens at the cap' },
      { p: CAP_DETAILS },
      { p: [
        'A key budget covers all the sandboxes that use that key.',
        `In a ${src('key budget test', PRICING + '#cap')} on ${f.cap.when}, ${f.cap.calls} model calls and ${f.cap.machines} machines shared a ${f.cap.cap} budget.`,
        `The machines stopped and the final charge was ${f.cap.charged}.`,
      ].join(' ') },
      { h2: 'How fast it starts' },
      { p: 'Tangle defaults to a Firecracker microVM with Docker as the fallback. Request `runtime: "firecracker"` to rule out the fallback.' },
      { p: [
        `We timed the ${src('first reply', BENCH)} from sandbox creation (${f.bench.window}). The test used ${f.bench.replyModels} to simulate a model reply.`,
        `Claude Code had ${firstReplyTiming('Claude Code')}. Codex had ${firstReplyTiming('Codex')}.`,
      ].join(' ') },
    ],
    faq: [
      { q: 'How long can one agent run?', a: `${unlimited ? 'As long as the job needs: your dollar cap and balance decide when it stops.' : `Until your dollar cap stops it, with a platform ceiling of ${runLimit}.`} The sandbox lifetime is separate. See the ${src('plan limits', LIMITS_URL)}.` },
      { q: 'Does a spend cap stop a running sandbox?', a: `Yes. ${SANDBOX_CAP_BEHAVIOR}` },
      { q: 'Does my budget cover model calls?', a: 'Yes, for calls through Tangle Router. With your own key or subscription, the provider handles model billing.' },
      { q: 'Is there free credit?', a: `${NO_FREE_CREDIT}.` },
    ],
  };
}

function untrusted(f: TangleFacts): Guide {
  const topup = formatUsdCents(Math.round(FIRST_TOPUP_MIN_USD * 100));
  const isolation = 'https://docs.tangle.tools/sandbox/security#isolated-sandboxes';
  return {
    slug: GUIDE_SLUGS[1],
    title: 'How to sandbox AI agents running untrusted code',
    answer: 'Run each task in a fresh Firecracker microVM on Tangle. Keep the agent and its keys outside, block outbound connections and verify the output on the host.',
    boundary: [
      ['[gVisor](https://gvisor.dev/docs/architecture_guide/intro/)', [
        'The Sentry, a user-space kernel, handles application system calls. It makes a restricted set of calls to the host kernel.',
        'Check which Linux interfaces your workload requires.',
      ].join(' ')],
      ['[Firecracker](https://firecracker-microvm.github.io/) microVM', [
        'For code from outside your team, require a separate guest kernel. Firecracker is the virtual machine monitor that runs the microVM using Linux KVM.',
        'The guest kernel handles the program’s system calls.',
      ].join(' ')],
      ['Hosted sandbox', [
        'Hosting determines who operates the machines. Running your own means [restricting the monitor and patching the host and guest](https://github.com/firecracker-microvm/firecracker/blob/main/docs/prod-host-setup.md).',
        'On Tangle, request `runtime: "firecracker"` to rule out a Docker fallback.',
      ].join(' ')],
    ],
    code: {
      lang: 'ts',
      setup: [
        `This example uses paid compute. Tangle offers no free credit. The minimum first top-up is ${topup}.`,
        `Use Node.js 24 on the host. In a new folder run \`npm install @tangle-network/sandbox@${dependencies['@tangle-network/sandbox']}\`. Save the example as \`check.mts\`.`,
        'Set `TANGLE_API_KEY` in the host environment with a [key from a funded account](https://id.tangle.tools/app/keys). One key pays for sandboxes and for model calls. Run `node check.mts`.',
      ],
      note: [
        'Expect `42, no outbound requests recorded`. The host checks a run that needs no network access. It requests deletion even if a check fails.',
        'To test enforcement, see the [blocked request example](https://docs.tangle.tools/sandbox/egress#prove-what-a-sandbox-reached).',
      ].join(' '),
      text: sandboxUntrusted.trim(),
      python: {
        text: sandboxUntrustedPy.trim(),
        setup: 'In Python 3.10 or later, run `pip install tangle-sandbox`, save the example as `check.py` and run `python check.py` with the same key.',
      },
    },
    blocks: [
      { h2: 'What belongs outside the sandbox?' },
      { p: [
        'Give your agent a tool that accepts source code and runs a fixed command in the sandbox. Disable access to the host shell and file system.',
        'Keep credentials and expected answers in your trusted process. Send only the source and input files needed for this task.',
      ].join(' ') },
      { p: 'Treat stdout, logs and patches as untrusted data. Limit how much you collect, check the format and test changes against cases the agent cannot edit. Require a separate approval before publishing or deploying anything.' },
      { h2: 'What does each setting protect?' },
      { p: `A normal sandbox can inherit your startup scripts, stored credentials and Hub access. [An isolated workspace](${isolation}) excludes those and disables SSH. It requires a fresh personal sandbox. The creation receipt reports the owner context and which secrets the service injected. It cannot establish VM isolation.` },
      { p: `If you omit the runtime, Tangle checks team and account defaults before using the platform default, a [Firecracker microVM](${RUNTIME_DOCS}) with Docker as the fallback. Docker containers share the host kernel. Naming the runtime explicitly prevents fallback. If creation fails, stop and check runtime availability.` },
      { p: `${DEFAULT_EGRESS} ${BLOCKED_EGRESS} The TypeScript SDK pinned above omits this optional setting. Keep preview ports closed and check which user owns a sandbox before accepting commands for its ID.` },
      { h2: 'When the job needs dependencies' },
      { p: 'Prefer reviewed dependencies prepared before the run. If a download is necessary, use `strict` and put only the registry in `allowDomains`. Tangle’s control plane and provisioned model endpoints remain reachable. Verify pinned artifacts against trusted hashes. Keep untrusted package scripts and source out of this step.' },
      { p: `Read [network activity](${EGRESS_DOCS}) before changing policy. Call \`await box.egress.update({ mode: "blocked" })\` before adding untrusted files. This starts a new activity window. Stop if the update fails.` },
      { h2: 'Limit the run and confirm cleanup' },
      { p: 'The example allows ten seconds for the command and requests a five-minute sandbox lifetime. A timeout can leave work running. Save the sandbox ID and check the [dashboard](https://sandbox.tangle.tools/) if deletion fails.' },
      { p: `On shared cores, ${STANDARD_LABEL} costs ${usd(f.standardHour)} an hour, billed by the second (${src('live price list', PRICE_LIST)}).` },
    ],
    faq: [
      { q: 'Is gVisor a microVM?', a: 'gVisor provides a user-space application kernel. Even when it uses KVM, the Sentry handles application system calls. A Firecracker microVM boots a separate guest kernel.' },
      { q: 'Can I put the agent in the sandbox too?', a: 'A fully blocked sandbox cannot call Router. The [control plane exception](https://docs.tangle.tools/sandbox/egress) requires a client that supports `allowControlPlane`. Use a separate blocked sandbox for untrusted execution when an agent needs those services.' },
      { q: 'What does an empty network log tell me?', a: 'Check `complete` in `box.egress.activity()`. An empty list with `complete: true` is evidence of no outbound requests in that window. An incomplete record is inconclusive.' },
      { q: 'Is there free credit?', a: `${NO_FREE_CREDIT}.` },
    ],
  };
}

function cheapest(f: TangleFacts): Guide {
  const jobHour = f.standardHour;
  const thousand = usd((jobHour * 1000 * 5) / 60, 2);
  const smallest = f.rate.cpuCoreHourUsd + f.rate.memoryGBHourUsd + STANDARD.diskGB * f.rate.diskGBHourUsd;
  return {
    slug: GUIDE_SLUGS[2],
    title: 'How much does a batch of sandbox jobs cost?',
    answer: [
      `Compute for 1,000 five-minute jobs comes to about ${thousand} on shared cores with ${STANDARD_LABEL} per job.`,
      `The hourly rate is ${usd(jobHour)}, billed by the second. Model calls and any network overages are separate.`,
    ].join(' '),
    code: {
      lang: 'ts',
      note: `Each job runs in its own sandbox. The example deletes it when the job ends. Keep the number in flight at what your plan allows.`,
      text: `import { Sandbox } from "@tangle-network/sandbox";

const client = new Sandbox({
  apiKey: process.env.TANGLE_API_KEY!,
  baseUrl: "https://sandbox.tangle.tools",
});

async function runJob(id: number) {
  const box = await client.create({
    resources: { cpuCores: ${STANDARD.cpu}, memoryMB: ${STANDARD.memoryGB * 1024}, diskGB: ${STANDARD.diskGB} },
    maxLifetimeSeconds: 600,
  });
  try {
    await box.fs.upload("./job.py", "/home/agent/job.py");
    return await box.exec(\`python3 /home/agent/job.py \${id}\`, { timeoutMs: 540_000 });
  } finally {
    await box.delete();
  }
}

// Start with one job. Limit parallel jobs to what your plan allows.
const result = await runJob(0);
console.log(result.stdout);`,
    },
    blocks: [
      { h2: 'What goes into the hourly rate' },
      { p: `Tangle adds ${f.cpu} per shared core, ${f.memory} per GB of memory and ${f.disk} per GB of disk each hour. The [billing formula](https://sandbox.tangle.tools/docs/cost) divides \`memoryMB\` by 1,024. Compute is billed by the second with a prorated minimum of ${f.minimum} per sandbox-hour (${src('live price list', PRICE_LIST)}).` },
      { h2: 'What a burst costs' },
      {
        table: {
          head: ['Job', 'Machine cost', 'Calculation'],
          rows: [
            [`Five minutes on ${STANDARD_LABEL}`, usd(jobHour / 12, 4), `${usd(jobHour)} an hour, including disk`],
            ['1,000 five-minute jobs', thousand, 'Total running time at the unrounded rate, before any model calls'],
            [`1 vCPU, 1 GiB memory, ${STANDARD.diskGB} GB disk`, `${usd(Math.max(smallest, f.rate.minChargeHourUsd))} an hour`,
              `Billed at the higher of the resource rate (${usd(smallest)}) and the hourly minimum (${f.minimum})`],
          ],
        },
      },
      { h2: 'Limits to plan around' },
      {
        list: [
          `${f.plans.payGo.name} runs ${f.plans.payGo.capacity} at a time. ${f.plans.pro.name} and ${f.plans.team.name} have no plan limit (${src('pricing', PRICING)}).`,
          `Sandbox creation succeeded in ${f.bench.createRate.rate} of our ${src('benchmark runs', BENCH)} (${f.bench.passWindow}).`,
          '`box.fs.upload` takes up to 2 GiB per file, in 1 MiB parts.',
          `Sandbox creation had ${f.bench.create} (${src('benchmarks', BENCH)}, ${f.bench.window}).`,
        ],
      },
    ],
    faq: [
      { q: 'Is the hourly minimum a minimum billed time?', a: `No. It is a floor on the hourly rate: a sandbox bills by the second at the larger of its resource rate and ${f.minimum} an hour.` },
      { q: 'Does a stopped sandbox cost anything?', a: `${stoppedCompute} ${stoppedGpu} ${stoppedFiles}` },
      { q: 'How many sandboxes can run at once?', a: `Up to ${f.plans.payGo.atOnce} on ${f.plans.payGo.name}. ${f.plans.pro.name} and ${f.plans.team.name} have no plan limit.` },
      { q: 'How big a file can I upload?', a: 'Up to 2 GiB per file, sent in 1 MiB parts.' },
    ],
  };
}

function perCustomer(f: TangleFacts): Guide {
  return {
    slug: GUIDE_SLUGS[3],
    title: 'One sandbox per customer, with a spend cap and a bill for each',
    answer: [
      'Give each customer a named sandbox with `client.instances.ensure({ key: "customer:42" })` and a separate API key with a budget.',
      'The next request can resume the same sandbox. Tangle bills your account. Use the ledger entries for each sandbox to invoice your customers.',
    ].join(' '),
    code: {
      lang: 'ts',
      note: 'Create one budgeted key per customer, for example `tangle keys create customer-42 --budget-usd 20`, and keep it in your own store.',
      text: `import { Sandbox } from "@tangle-network/sandbox";

export async function reply(customerId: string, key: string, text: string, messageId: string) {
  const client = new Sandbox({ apiKey: key, baseUrl: "https://sandbox.tangle.tools" });
  const instance = await client.instances.ensure({
    key: \`customer:\${customerId}\`,
    profile: { version: "v1", backend: { type: "claude-code" } },
    create: {
      resources: { cpuCores: 1, memoryMB: 2048, diskGB: 10 },
      idleTimeoutSeconds: 900,
    },
  });
  return instance.turn(text, { thread: "main", turnId: messageId });
}`,
    },
    blocks: [
      { h2: 'What one customer cost in a real run' },
      { p: `On ${f.fleet.when}, ${f.fleet.customers} customers' agents each fixed a task in their own sandbox. The sandboxes came to ${f.fleet.machine} in all, ${f.fleet.perMachine} each on average, and the model calls to ${f.fleet.model}. Every amount came from the ledger grouped by sandbox (\`${f.fleet.ledger}\`), the same lines you would bill from (${src('pricing', PRICING)}).` },
      {
        table: {
          head: ['Piece', 'What it does', 'Source'],
          rows: [
            ['`instances.ensure`', 'One sandbox per key you choose: creates it, resumes it when stopped, replaces it when deleted; concurrent callers get the same sandbox', src('docs', 'https://docs.tangle.tools/sandbox/instances')],
            ['A key per customer', '`--budget-usd` caps the key’s compute and Tangle Router calls together', src('pricing', PRICING + '#cap')],
            ['The ledger', 'Every charge is a line with its sandbox, its type and its amount', src('pricing', PRICING)],
            ['Shared cores', `${usd(f.standardHour)} an hour for ${STANDARD_LABEL}, billed by the second`, src('live price list', PRICE_LIST)],
          ],
        },
      },
      { h2: 'What happens at the cap' },
      { p: CAP_DETAILS },
      { h2: 'What you build yourself' },
      {
        list: [
          'Invoicing your customers: Tangle does not send them bills. You read the ledger lines per sandbox and charge them in your own billing.',
          '`client.usage()` gives today’s totals for your account; per-customer totals come from the ledger, grouped by sandbox.',
          `${f.plans.payGo.name} runs ${f.plans.payGo.capacity} at a time. ${f.plans.pro.name} and ${f.plans.team.name} have no plan limit.`,
        ],
      },
    ],
    faq: [
      { q: 'How do I get one sandbox per customer without storing sandbox ids?', a: '`client.instances.ensure({ key })` returns the same sandbox for the same key: it creates the first one, resumes a stopped one and replaces a deleted one. The platform records which sandbox serves each key.' },
      { q: 'How do I keep customer budgets separate?', a: 'Create a dedicated key for each customer and set its budget. Use that key for all of that customer’s sandboxes.' },
      { q: 'Does Tangle invoice my customers?', a: 'No. Tangle bills your account. Each charge is a ledger line with its sandbox, so you can bill each customer from their sandbox’s lines.' },
      { q: 'What does a stopped sandbox cost?', a: `${stoppedCompute} ${stoppedGpu} ${stoppedFiles}` },
    ],
  };
}

function router(f: TangleFacts): Guide {
  const cells = tangleRouterCells(f);
  const columns = [{ name: 'Tangle Router', cells }];
  return {
    slug: GUIDE_SLUGS[4],
    title: 'Check the cost of a model call with Tangle Router',
    answer: [
      'Point your OpenAI client at `https://router.tangle.tools/v1` with a Tangle key. Read the exact dollar charge in `usage.cost` when available.',
      'Set a dollar budget on the key to refuse calls that would exceed it.',
    ].join(' '),
    code: {
      lang: 'ts',
      note: '`usage.cost` is the amount taken from your balance for that call. It is left out, never sent as 0, when the charge is estimated or unknown, when you bring your own provider key, and on a refused call. ' + PROVIDER_KEY + ' A stream carries it on its last data frame, and a non-streamed answer also sends it in the `X-Tangle-Cost-USD` header.',
      text: `import OpenAI from "openai";

const client = new OpenAI({
  apiKey: process.env.TANGLE_API_KEY,
  baseURL: "https://router.tangle.tools/v1",
});

// OpenAI's types omit usage.cost, OpenRouter's field for the charge.
type Charged = OpenAI.ChatCompletion & {
  usage: OpenAI.CompletionUsage & { cost?: number };
};

const response = (await client.chat.completions.create({
  model: "openai/gpt-4o-mini",
  messages: [{ role: "user", content: "One sentence on sandboxes." }],
})) as Charged;

console.log(response.choices[0].message.content);
console.log("charged USD", response.usage.cost);`,
    },
    blocks: [
      { h2: 'What the cost looks like' },
      { p: `In our published test of the Router, a non-streamed \`deepseek/deepseek-v4.1-flash\` call of 38 input tokens and 62 output tokens returned \`usage.cost: 0.000135778\`, the rounded sum of 38 × \`x-tangle-price-input\` and 62 × \`x-tangle-price-output\`. Its \`x-tangle-cost-usd\` header matched. A streamed call's last usage chunk carried \`usage.cost\` the same way (${src('the test', ROUTER_RECORD)}).` },
      { h2: 'What Tangle Router bills and reports' },
      { md: tableMarkdown(ROUTER_ROWS, columns), html: 'router-table' },
    ],
    faq: [
      { q: 'How do I see what one request cost?', a: 'Read `usage.cost` in the response: in the body of a non-streamed answer, or in the last usage chunk of a stream. It is there on chat completions, the Responses API and Messages alike, and is omitted, never 0, when any amount is estimated or unknown. A non-streamed answer also sends the same amount in the `X-Tangle-Cost-USD` header.' },
      { q: 'Is it OpenAI-compatible?', a: 'Yes: `/v1/chat/completions`, with `/v1/messages` for Anthropic clients and `/v1/responses` for the OpenAI Responses API.' },
      { q: 'Can I cap spend per key?', a: `Yes. A key's dollar budget refuses calls past it with 402, and each call reserves its worst-case cost first, so calls sent together cannot overshoot. In the ${f.cap.when} production test, ${f.cap.over} was charged past a ${f.cap.cap} cap.` },
      { q: 'Is there free credit?', a: 'No. Paid calls draw on your prepaid Tangle balance.' },
    ],
  };
}

let guides: Promise<Guide[]> | undefined;

export function loadGuides(): Promise<Guide[]> {
  guides ??= tangleFacts().then((f) => [
    longJobs(f), untrusted(f), cheapest(f), perCustomer(f), router(f),
  ]);
  return guides;
}

export async function loadGuide(slug: string): Promise<Guide> {
  const g = (await loadGuides()).find((x) => x.slug === slug);
  if (!g) throw new Error(`guides: no guide "${slug}"`);
  return g;
}

export const guidePath = (slug: string) => `/guides/${slug}/`;
export const guideMdPath = (slug: string) => `/guides/${slug}.md`;

/** The guide as Markdown, for agents that fetch the .md copy. Same copy as the page, block for block. */
export function guideMarkdown(g: Guide): string {
  const out = [`# ${g.title}`, '', g.answer, '', `Page: https://tangle.tools${guidePath(g.slug)}`, ''];
  if (g.boundary) {
    out.push('## gVisor, Firecracker and hosted sandboxes', '');
    for (const [term, description] of g.boundary) out.push(`- ${term} — ${description}`);
    out.push('');
  }
  for (const step of g.code.setup ?? []) out.push(step, '');
  out.push(`\`\`\`${g.code.lang}`, g.code.text, '```', '');
  if (g.code.python) out.push(g.code.python.setup, '', '```python', g.code.python.text, '```', '');
  out.push(g.code.note, '');
  for (const b of g.blocks) {
    if ('h2' in b) out.push(`## ${b.h2}`, '');
    else if ('p' in b) out.push(b.p, '');
    else if ('list' in b) out.push(...b.list.map((l) => `- ${l}`), '');
    else if ('table' in b) out.push(`| ${b.table.head.map(mdCell).join(' | ')} |`, `|${b.table.head.map(() => '---').join('|')}|`, ...b.table.rows.map((r) => `| ${r.map(mdCell).join(' | ')} |`), '');
    else out.push(b.md, '');
  }
  out.push('[Compare sandboxes](https://tangle.tools/compare/)', '');
  out.push('## Questions', '');
  for (const { q, a } of g.faq) out.push(`### ${q}`, '', a, '');
  out.push(startNowMarkdown(startNowTag(guideMdPath(g.slug))));
  return out.join('\n').replace(/\]\(\//g, '](https://tangle.tools/');
}

/** The GET handler of /guides/<slug>.md. One file per guide, because an Astro route's getStaticPaths name is refused as a duplicate export here. */
export const markdownRoute = (slug: (typeof GUIDE_SLUGS)[number]) => async () =>
  new Response(guideMarkdown(await loadGuide(slug)), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });

/** FAQPage structured data, from the same questions the page prints. */
export function faqJsonLd(g: Guide) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: g.faq.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: inlineText(a) } })),
  };
}
