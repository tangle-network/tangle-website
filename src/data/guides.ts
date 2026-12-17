// One page per question a buyer's agent searches for, each served at /guides/<slug>/ and as /guides/<slug>.md.
// Every guide opens with the answer, gives numbers, one short code sample and an honest "when to choose someone else".
// Tangle numbers come from facts.ts and rival numbers from rival-facts.ts, so no figure is typed twice.
import { inlineText, mdCell } from './inline';
import { startNowMarkdown, startNowTag } from './start-now.mjs';
import { tangleFacts, usd, PRICE_LIST, type TangleFacts } from './facts';
import { BLOCKED_STILL_REACHES, EGRESS_DOCS, ROUTER_RECORD, RUNTIME_DOCS, ROUTER_ROWS, tableMarkdown, tangleRouterCells, checkedLine } from './compare-table';
import { CHECKED, ROUTER_RIVALS, SANDBOX_RIVALS } from './rival-facts';
import { NO_FREE_CREDIT } from './first-topup.mjs';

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
  code: { lang: 'ts' | 'bash'; text: string; note: string };
  blocks: Block[];
  alternatives: string[];
  faq: { q: string; a: string }[];
}

export const GUIDE_SLUGS = [
  'claude-code-codex-cloud-spend-cap',
  'sandbox-for-untrusted-ai-code',
  'cheapest-sandbox-per-vcpu-hour',
  'sandbox-per-customer-billing',
  'openai-compatible-router-per-request-cost',
] as const;

const PRICING = '/pricing/';
const BENCH = '/benchmarks/';
const rival = (slug: string) => {
  const r = SANDBOX_RIVALS.find((x) => x.slug === slug);
  if (!r) throw new Error(`guides: no rival "${slug}"`);
  return r;
};
const src = (label: string, url?: string) => (url ? `[${label}](${url})` : label);

function longJobs(f: TangleFacts): Guide {
  const eight = usd(f.twoByFour * 8, 2);
  return {
    slug: GUIDE_SLUGS[0],
    title: 'Run Claude Code or Codex in the cloud for hours, with a hard spend cap',
    answer: `Create a Tangle sandbox with Claude Code or Codex already installed, give it a key with a dollar budget, and hand it the task. A 2 vCPU, 4 GB sandbox costs ${f.twoByFourHour} an hour, so an 8-hour run is ${eight} of compute before disk and model calls. When the key's budget is spent, Tangle refuses the next charge and the sandbox stops.`,
    code: {
      lang: 'ts',
      note: 'Create the key first with `tangle keys create overnight-agent --budget-usd 10`. `dispatchPrompt` returns once the run starts, and the run keeps going if your process exits.',
      text: `import { Sandbox } from "@tangle-network/sandbox";

// A key created with: tangle keys create overnight-agent --budget-usd 10
const client = new Sandbox({
  apiKey: process.env.TANGLE_API_KEY!,
  baseUrl: "https://sandbox.tangle.tools",
});

const box = await client.create({
  backend: { type: "claude-code" }, // or "codex"
  git: { url: "https://github.com/your-org/your-repo" },
  maxLifetimeSeconds: 8 * 3600, // stop after 8 hours, busy or not
  idleTimeoutSeconds: 900, // stop after 15 idle minutes
});

await box.dispatchPrompt("Upgrade to React 19 and make every test pass.", {
  sessionId: "main",
});
const result = await box.session("main").result();
console.log(result.success, result.response);`,
    },
    blocks: [
      { h2: 'What an 8-hour run costs' },
      {
        table: {
          head: ['Item', 'Amount', 'Source'],
          rows: [
            ['CPU', `${f.cpu} per vCPU-hour`, src('live price list', PRICE_LIST)],
            ['Memory', `${f.memory} per GB-hour`, src('live price list', PRICE_LIST)],
            ['A 2 vCPU, 4 GB sandbox', `${f.twoByFourHour} an hour, ${eight} for 8 hours, before disk`, src('pricing', PRICING)],
            ['Minimum', `${f.minimum} an hour per running sandbox; a stopped sandbox costs nothing`, src('pricing', PRICING)],
            ['Model calls on Tangle Router', 'Each model’s listed per-token price, from the same balance', src('router.tangle.tools/models', 'https://router.tangle.tools/models')],
            ['Model calls on your Claude or ChatGPT plan', 'Billed by that plan; Tangle bills only the compute', src('docs', 'https://sandbox.tangle.tools/docs/cloud-agents/claude-code')],
            ['Plan', `${f.plans.payGo.name} runs ${f.plans.payGo.concurrency.replace(' concurrent sandbox', '')} sandbox at a time; ${f.plans.pro.name} is ${f.plans.pro.price} a month with that much credit and no sandbox limit`, src('pricing', PRICING)],
          ],
        },
      },
      { h2: 'What the cap does to running work' },
      { p: `A key's budget covers the sandbox's compute and the agent's model calls on Tangle Router. Each model call reserves its worst-case cost before it starts, so calls that arrive together cannot overshoot, and a running sandbox stops when its own next charge is refused. In a production test on ${f.cap.when}, a key with a ${f.cap.cap} cap sent ${f.cap.calls} model calls and started ${f.cap.machines} sandboxes at once: it was charged ${f.cap.charged}, ${f.cap.over} past the cap, and ${f.cap.stopped} of ${f.cap.machines} sandboxes stopped (${src('pricing', PRICING)}).` },
      { p: `For many agents at once, a fleet takes \`budgetUsd\` and mints its own key with that budget; a turn the budget refuses ends \`budget_exhausted\` and the fleet starts no more agents (${src('fleet docs', 'https://docs.tangle.tools/sandbox/agents-fleet')}).` },
      { h2: 'How fast it starts' },
      { p: `From create to Claude Code's first reply took ${f.bench.claude.p50} at p50 and ${f.bench.claude.p95} at p95 over ${f.bench.claude.n} runs; Codex took ${f.bench.codex.p50} and ${f.bench.codex.p95} (${src('benchmarks', BENCH)}, ${f.bench.window}).` },
      { h2: 'Keeping a long run alive' },
      {
        list: [
          '`maxLifetimeSeconds` stops the sandbox at a fixed time, busy or not; `idleTimeoutSeconds` stops it when nothing happens.',
          '`dispatchPrompt` returns once the run is admitted; read the result later with `box.session(id).result()`, from any process.',
          'A stopped sandbox keeps its files and sessions; `box.resume()` brings it back, so a long job can be several turns in one session.',
          `Snapshots and forks let you save a known-good state and branch from it (${src('docs', 'https://docs.tangle.tools/sandbox/snapshots')}).`,
        ],
      },
    ],
    alternatives: [
      `You want every sandbox to be a microVM without asking: ${rival('e2b').name}, Vercel Sandbox and Fly.io Sprites default to Firecracker. On Tangle you set \`runtime: "firecracker"\`.`,
      `You want to try it free: E2B gives $100 once and Modal $30 a month. Tangle has no free credit.`,
      'You need GPUs inside the sandbox: Modal and Daytona offer GPU sandboxes.',
      'You need the sandbox inside your own cloud account: E2B (Enterprise), Northflank and Daytona offer that. Tangle does not yet.',
    ],
    faq: [
      { q: 'Does the spend cap stop a sandbox that is already running?', a: `Yes. Tangle refuses any charge past the key's budget, and a running sandbox stops when its next charge is refused. In the ${f.cap.when} production test, ${f.cap.stopped} of ${f.cap.machines} sandboxes stopped and ${f.cap.over} was charged past a ${f.cap.cap} cap.` },
      { q: 'Does the budget cover model calls or only compute?', a: 'Both, when the agent’s model runs on Tangle Router. With your own Claude or ChatGPT subscription, model usage goes to that plan and the budget covers the compute.' },
      { q: 'Can Claude Code use my Claude Pro or Max plan?', a: 'Yes. Store the token from `claude setup-token` as a Tangle secret and name it in `backend.model.cliAuth`; Tangle then bills only the sandbox.' },
      { q: 'How long can a sandbox run?', a: 'As long as the `maxLifetimeSeconds` you set. A stopped sandbox keeps its files and resumes.' },
      { q: 'Is there free credit?', a: `${NO_FREE_CREDIT}.` },
    ],
  };
}

function untrusted(f: TangleFacts): Guide {
  return {
    slug: GUIDE_SLUGS[1],
    title: 'A sandbox for untrusted LLM-generated code: isolation and egress',
    answer: 'Create the sandbox with `runtime: "firecracker"` so the code gets its own kernel, install what it needs under a strict allowlist, then switch egress to blocked before the code runs. Firecracker is already the default; naming it guarantees the sandbox never lands in a Docker container instead. Egress starts on a default allowlist.',
    code: {
      lang: 'ts',
      note: '`egress.update` changes the policy on the running sandbox. `egress.activity` returns every host the sandbox reached, and says whether that record is complete.',
      text: `import { Sandbox } from "@tangle-network/sandbox";

const client = new Sandbox({
  apiKey: process.env.TANGLE_API_KEY!,
  baseUrl: "https://sandbox.tangle.tools",
});

const box = await client.create({
  runtime: "firecracker", // a microVM with its own kernel
  egressPolicy: { mode: "strict", allowDomains: ["pypi.org", "files.pythonhosted.org"] },
  maxLifetimeSeconds: 900,
});
try {
  // generatedCode and generatedRequirements are what your model wrote.
  await box.write("main.py", generatedCode);
  await box.write("requirements.txt", generatedRequirements);
  await box.exec("pip install -r requirements.txt");
  await box.egress.update({ mode: "blocked" }); // cut the network first
  const run = await box.exec("python3 main.py", { timeoutMs: 60_000 });
  console.log(run.exitCode, run.stdout);
  const reached = await box.egress.activity({ limit: 500 });
  console.log(reached.complete, reached.destinations);
} finally {
  await box.delete();
}`,
    },
    blocks: [
      { h2: 'Defaults, and what you can ask for' },
      {
        table: {
          head: ['', 'Default', 'On request', 'Source'],
          rows: [
            ['Isolation', 'A Firecracker microVM with its own kernel, falling back to a Docker container', 'Name the runtime (`runtime: "firecracker"` or `"docker"`) and it never falls back to the other', src('docs', RUNTIME_DOCS)],
            ['Egress', 'A default allowlist: package registries, GitHub, GitLab, Bitbucket, container registries, model endpoints and public Tangle sites', '`open`, `strict` with your `allowDomains`, or `blocked`; changeable while the sandbox runs', src('docs', EGRESS_DOCS)],
            ['Secrets', 'None in the sandbox', 'A proxy secret: the sandbox sees a placeholder, and the proxy adds the value only on requests to the hosts you name', src('docs', EGRESS_DOCS)],
            ['Evidence', '`egress.denials()`, best effort', '`egress.activity()`: allowed and refused hosts, with `complete: true` when the record is whole', src('docs', EGRESS_DOCS)],
          ],
        },
      },
      { h2: 'What blocked does not block' },
      { p: `Blocked means no outbound internet. It is not an air gap: a blocked sandbox still reaches ${BLOCKED_STILL_REACHES}, and the Sandbox API. The ${src('egress docs', EGRESS_DOCS)} list every host each mode reaches. If the code must reach nothing at all, blocked is not enough today.` },
      { h2: 'Upload and run limits' },
      {
        list: [
          '`box.fs.upload` takes up to 2 GiB per file, in 1 MiB parts, and resumes an interrupted upload. Uploads travel inbound, so they work under every egress mode.',
          '`maxLifetimeSeconds` ends the sandbox at a fixed time, and `exec` takes a `timeoutMs`, so runaway code stops on your schedule.',
          `Every sandbox bills at ${f.cpu} per vCPU-hour and ${f.memory} per GB-hour, by the second (${src('live price list', PRICE_LIST)}).`,
        ],
      },
    ],
    alternatives: [
      'You want a microVM for every sandbox without setting an option: E2B, Vercel Sandbox, Fly.io Sprites and Cloudflare Sandbox default to one, and Northflank uses one for CPU sandboxes.',
      'You want the internet off unless you turn it on: Cloudflare Sandbox starts with `enableInternet: false`.',
      'You must keep generated code inside your own cloud account: E2B (Enterprise), Northflank and Daytona run there. Tangle does not yet.',
    ],
    faq: [
      { q: 'Is a Tangle sandbox a microVM by default?', a: 'Yes. Since 16 Dec 2026 a new sandbox is a Firecracker microVM with its own kernel, and Docker is the fallback. Name `runtime: "firecracker"` to rule out the fallback, or `runtime: "docker"` for a container.' },
      { q: 'Can code in a blocked sandbox reach the internet?', a: `No outbound internet, but blocked is not an air gap: the sandbox still reaches ${BLOCKED_STILL_REACHES}, and the Sandbox API.` },
      { q: 'Can the generated code read my API keys?', a: 'Not if you store them as proxy secrets: the sandbox gets a placeholder, and the proxy adds the real value only on HTTPS requests to the hosts you name.' },
      { q: 'How do I prove what the code reached?', a: '`box.egress.activity()` lists every allowed and refused host. An empty list with `complete: true` is evidence the sandbox reached nothing.' },
    ],
  };
}

function cheapest(f: TangleFacts): Guide {
  const jobHour = f.twoByFour;
  const thousand = usd((jobHour * 1000 * 5) / 60, 2);
  const smallest = f.rate.cpuCoreHourUsd + f.rate.memoryGBHourUsd;
  const order = [...SANDBOX_RIVALS];
  return {
    slug: GUIDE_SLUGS[2],
    title: 'The cheapest agent sandbox per vCPU-hour, for burst batch jobs',
    answer: `Tangle lists ${f.cpu} per vCPU-hour and ${f.memory} per GB-hour, billed by the second: the lowest vCPU rate among the eight sandbox providers we compared on ${CHECKED}. A thousand 5-minute jobs on 2 vCPU and 4 GB cost ${thousand} of compute. Running them in parallel needs the ${f.plans.pro.name} plan (${f.plans.pro.price} a month, all of it usage credit).`,
    code: {
      lang: 'ts',
      note: `Each job is its own sandbox, deleted when it ends, so you pay for its seconds only. Keep the number in flight at what your plan allows.`,
      text: `import { Sandbox } from "@tangle-network/sandbox";

const client = new Sandbox({
  apiKey: process.env.TANGLE_API_KEY!,
  baseUrl: "https://sandbox.tangle.tools",
});

async function runJob(id: number) {
  const box = await client.create({
    resources: { cpuCores: 2, memoryMB: 4096, diskGB: 10 },
    maxLifetimeSeconds: 600,
  });
  try {
    await box.fs.upload("./job.py", "/home/agent/job.py");
    return await box.exec(\`python3 /home/agent/job.py \${id}\`, { timeoutMs: 540_000 });
  } finally {
    await box.delete();
  }
}

// 1,000 jobs, 50 in flight at a time.
for (let start = 0; start < 1000; start += 50) {
  const batch = Array.from({ length: 50 }, (_, i) => runJob(start + i));
  await Promise.allSettled(batch);
}`,
    },
    blocks: [
      { h2: 'Rates, side by side' },
      {
        table: {
          head: ['Provider', 'Per vCPU-hour', 'Per GB-hour of memory', 'Source'],
          rows: [
            ['Tangle', `${f.cpu}, by the second, never below ${f.minimum} an hour per sandbox`, f.memory, src('live price list', PRICE_LIST)],
            ...order.map((r) => [r.name, r.cells.cpu.v, r.cells.memory.v, src(new URL(r.cells.cpu.src!).host.replace(/^www\./, ''), r.cells.cpu.src)]),
          ],
        },
      },
      { p: `Units differ: some providers quote GiB, and Modal prices a physical core, which it counts as 2 vCPU. Fly.io Sprites, Vercel Sandbox and Cloudflare Sandbox bill CPU only while it is busy, so for jobs that mostly wait on the network their bill can come out lower than the rate suggests. Checked ${CHECKED}.` },
      { h2: 'What a burst costs' },
      {
        table: {
          head: ['Job', 'Compute', 'How'],
          rows: [
            ['One 5-minute job, 2 vCPU and 4 GB', usd(jobHour / 12, 4), `${f.twoByFourHour} an hour × 5 minutes`],
            ['1,000 of them', thousand, 'Billed by the second; nothing after delete'],
            ['A 1 vCPU, 1 GB sandbox', `${f.minimum} an hour`, `Its rate (${usd(smallest)}) is under the ${f.minimum} floor, so the floor applies; the floor is a minimum rate, not a minimum billed time`],
          ],
        },
      },
      { h2: 'Limits to plan around' },
      {
        list: [
          `${f.plans.payGo.name} runs ${f.plans.payGo.concurrency.replace(' concurrent sandbox', '')} sandbox at a time; ${f.plans.pro.name} and ${f.plans.team.name} have no sandbox limit (${src('pricing', PRICING)}).`,
          `Our create test passed ${f.bench.createRate.passed} of ${f.bench.createRate.attempts} times (${f.bench.createRate.rate}) in the last benchmark window, so retry a failed create (${src('benchmarks', BENCH)}).`,
          '`box.fs.upload` takes up to 2 GiB per file, in 1 MiB parts.',
          `A new sandbox is ready in ${f.bench.create.p50} at p50 and ${f.bench.create.p95} at p95 (${src('benchmarks', BENCH)}).`,
        ],
      },
    ],
    alternatives: [
      'Your jobs need GPUs: Modal and Daytona run GPU sandboxes; on Tangle a GPU is a separate lease.',
      'You need thousands at once on day one: Modal allows 250 at once free and 10,000 on Team; Vercel Sandbox allows 10,000 on Pro.',
      'Your jobs mostly wait on I/O: active-CPU billing on Vercel Sandbox, Cloudflare Sandbox or Fly.io Sprites may cost less than any list rate.',
      'You want free credit for a trial: Modal gives $30 a month, Northflank up to $20 a month, Daytona $200 and E2B $100.',
    ],
    faq: [
      { q: 'Is the hourly minimum a minimum billed time?', a: `No. It is a floor on the hourly rate: a sandbox bills by the second at the larger of its resource rate and ${f.minimum} an hour.` },
      { q: 'Does a stopped sandbox cost anything?', a: 'No. A stopped sandbox accrues no compute or disk charge until it runs again.' },
      { q: 'How many sandboxes can run at once?', a: `${f.plans.payGo.name}: ${f.plans.payGo.concurrency.replace(' concurrent sandbox', '')}. ${f.plans.pro.name} and ${f.plans.team.name}: no sandbox limit.` },
      { q: 'How big a file can I upload?', a: 'Up to 2 GiB per file, sent in 1 MiB parts.' },
    ],
  };
}

function perCustomer(f: TangleFacts): Guide {
  return {
    slug: GUIDE_SLUGS[3],
    title: 'One sandbox per customer, with a spend cap and a bill for each',
    answer: 'Give each customer one named sandbox with `client.instances.ensure({ key: "customer:<id>" })`: it creates the sandbox the first time and resumes it after. Give each customer its own key with a dollar budget, so one customer cannot spend past its cap, and read each sandbox’s charges from the ledger to bill them. Tangle bills you; you bill your customers.',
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
            ['A key per customer', '`--budget-usd` caps everything that key spends, compute and model calls; a running sandbox stops when its next charge is refused', src('pricing', PRICING)],
            ['The ledger', 'Every charge is a line with its sandbox, its type and its amount', src('pricing', PRICING)],
            ['Rates', `${f.cpu} per vCPU-hour, ${f.memory} per GB-hour, ${f.minimum} an hour minimum per running sandbox, nothing while stopped`, src('live price list', PRICE_LIST)],
          ],
        },
      },
      { h2: 'What you build yourself' },
      {
        list: [
          'Invoicing your customers: Tangle does not send them bills. You read the ledger lines per sandbox and charge them in your own billing.',
          '`client.usage()` gives today’s totals for your account; per-customer totals come from the ledger, grouped by sandbox.',
          `Concurrency: ${f.plans.payGo.name} runs one sandbox at a time, so more than one customer needs ${f.plans.pro.name} (${f.plans.pro.price} a month, all of it usage credit) or ${f.plans.team.name}.`,
        ],
      },
    ],
    alternatives: [
      'Each customer’s machine must live in your own cloud account: Northflank and E2B (Enterprise) offer that.',
      'Your customers are spread worldwide and need a nearby region: Vercel Sandbox lists 19 regions and Northflank 17. Tangle runs in eu1 and us1.',
      'You want long-lived machines that sleep between visits and checkpoint fast: Fly.io Sprites is built around that.',
      'You only need per-customer budgets on model calls, self-hosted: LiteLLM sets budgets per key, user and team.',
    ],
    faq: [
      { q: 'How do I get one sandbox per customer without storing sandbox ids?', a: '`client.instances.ensure({ key })` returns the same sandbox for the same key: it creates the first one, resumes a stopped one and replaces a deleted one. The platform records which sandbox serves each key.' },
      { q: 'Can one customer run up another customer’s bill?', a: 'Not if each customer has its own budgeted key: a charge past that key’s budget is refused, and its running sandbox stops.' },
      { q: 'Does Tangle invoice my customers?', a: 'No. Tangle bills your account. Each charge is a ledger line with its sandbox, so you can bill each customer from their sandbox’s lines.' },
      { q: 'What does an idle customer cost?', a: 'Nothing while their sandbox is stopped. Set `idleTimeoutSeconds` and it stops itself; the next `ensure` resumes it with its files.' },
    ],
  };
}

function router(f: TangleFacts): Guide {
  const cells = tangleRouterCells(f);
  const columns = [{ name: 'Tangle Router', cells }, ...ROUTER_RIVALS.map((r) => ({ name: r.name, cells: r.cells }))];
  return {
    slug: GUIDE_SLUGS[4],
    title: 'An OpenAI-compatible router that reports each request’s cost',
    answer: 'Point any OpenAI client at `https://router.tangle.tools/v1` with a Tangle key. Every answer with an exact charge carries the dollars it cost as `usage.cost`, the field OpenRouter uses, streamed or not, and a dollar budget on the key refuses calls past it.',
    code: {
      lang: 'ts',
      note: '`usage.cost` is the amount taken from your balance for that call. It is left out, never sent as 0, when the charge is estimated or unknown, when you bring your own provider key, and on a refused call. A stream carries it on its last data frame, and a non-streamed answer also sends it in the `X-Tangle-Cost-USD` header.',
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
      { p: `In our published test of the Router, a non-streamed \`deepseek/deepseek-v4.1-flash\` call of 38 input tokens and 62 output tokens returned \`usage.cost: 0.000135778\`, which is 38 × \`x-tangle-price-input\` plus 62 × \`x-tangle-price-output\` and the same amount as its \`x-tangle-cost-usd\` header. A streamed call's last usage chunk carried \`usage.cost\` the same way (${src('the test', ROUTER_RECORD)}).` },
      { h2: 'Tangle Router, OpenRouter and LiteLLM' },
      { md: tableMarkdown(ROUTER_ROWS, columns), html: 'router-table' },
      { p: checkedLine },
    ],
    alternatives: [
      'You want the largest catalog, free models, or zero-retention routing on every plan: OpenRouter.',
      'You want the router inside your own network with your own provider keys and no per-request charge: LiteLLM is open source and self-hosted.',
      'You need EU in-region routing: OpenRouter offers it on Business and Enterprise.',
    ],
    faq: [
      { q: 'How do I see what one request cost?', a: 'Read `usage.cost` in the response: in the body of a non-streamed answer, or in the last usage chunk of a stream. It is there on chat completions, the Responses API and Messages alike, and is omitted, never 0, when any amount is estimated or unknown. A non-streamed answer also sends the same amount in the `X-Tangle-Cost-USD` header.' },
      { q: 'Is it OpenAI-compatible?', a: 'Yes: `/v1/chat/completions`, with `/v1/messages` for Anthropic clients and `/v1/responses` for the OpenAI Responses API.' },
      { q: 'Can I cap spend per key?', a: `Yes. A key's dollar budget refuses calls past it with 402, and each call reserves its worst-case cost first, so calls sent together cannot overshoot. In the ${f.cap.when} production test, ${f.cap.over} was charged past a ${f.cap.cap} cap.` },
      { q: 'Is there free credit?', a: 'No. Calls draw on your prepaid Tangle balance at each model’s listed price.' },
    ],
  };
}

const builders = [longJobs, untrusted, cheapest, perCustomer, router];

export async function loadGuides(): Promise<Guide[]> {
  const f = await tangleFacts();
  return builders.map((b) => b(f));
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
  const out = [`# ${g.title}`, '', g.answer, '', `Page: https://tangle.tools${guidePath(g.slug)} · Checked ${CHECKED}`, '', `\`\`\`${g.code.lang}`, g.code.text, '```', '', g.code.note, ''];
  for (const b of g.blocks) {
    if ('h2' in b) out.push(`## ${b.h2}`, '');
    else if ('p' in b) out.push(b.p, '');
    else if ('list' in b) out.push(...b.list.map((l) => `- ${l}`), '');
    else if ('table' in b) out.push(`| ${b.table.head.map(mdCell).join(' | ')} |`, `|${b.table.head.map(() => '---').join('|')}|`, ...b.table.rows.map((r) => `| ${r.map(mdCell).join(' | ')} |`), '');
    else out.push(b.md, '');
  }
  out.push('## When to choose someone else', '', ...g.alternatives.map((a) => `- ${a}`), '', 'Rival figures: [tangle.tools/compare](https://tangle.tools/compare/), each linked to the rival’s own page.', '');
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
