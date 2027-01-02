// One page per question, each served at /guides/<slug>/ and as /guides/<slug>.md.
// The HTML and Markdown copies share the same rate card, examples and limits.
import { inlineText, mdCell, where } from './inline';
import { startNowMarkdown, startNowTag } from './start-now.mjs';
import { MODEL_BILLING, STANDARD, STANDARD_LABEL } from '../components/home/price';
import { dependencies } from '../../scripts/examples-typecheck/package.json';
import sandboxUntrusted from '../../scripts/examples-typecheck/guides/sandbox-untrusted.mts?raw';
import continueSession from '../../scripts/examples-typecheck/guides/continue-session.mts?raw';
import installFirst from '../../scripts/examples-typecheck/guides/install-first.mts?raw';
import parallelFile from '../../scripts/examples-typecheck/guides/parallel-agents.mts?raw';
import keyBudgetFile from '../../scripts/examples-typecheck/guides/key-budget.mts?raw';
import customerFile from '../../scripts/examples-typecheck/guides/customer-agent.mts?raw';
import oneApiFile from '../../scripts/examples-typecheck/guides/one-api.mts?raw';
import sandboxUntrustedPy from '../../scripts/examples-typecheck/guides/sandbox-untrusted.py?raw';
import { runCeiling, LIMITS_URL } from './plan-limits.mjs';
import { stoppedCompute, stoppedFiles, stoppedGpu } from './billing';
import { firstReplyTiming, tangleFacts, usd, PRICE_LIST, SANDBOX_CAP_BEHAVIOR, type TangleFacts } from './facts';
import { DEFAULT_EGRESS, BLOCKED_EGRESS, EGRESS_DOCS, ROUTER_RECORD, RUNTIME_DOCS, ROUTER_ROWS, tangleRouterCells } from './compare-table';
import { PROVIDER_KEY } from './router-billing.mjs';
import { formatUsdCents } from './plans.mjs';
import { FIRST_TOPUP_MIN_USD, PREPAID } from './first-topup.mjs';
import { diskSince, hourLabel, hourlyPrice } from './sandbox-hour.mjs';
import { COUNTED, START_DATES, oneApiAgents } from './one-api';
import { KEY_BUDGET, ONE_CALL } from './key-budget';
import { RUN } from './parallel-run';
import { CUSTOMERS } from './customer-agents';
import { MACHINE, MACHINE_LABEL, providerLogos, sandboxPrices } from './sandbox-prices';

export type Block =
  | { h2: string }
  | { p: string }
  | { list: string[] }
  | { table: { head: string[]; rows: string[][] } }
  /** A file, and what it printed: a line that starts with "$ " is a command. */
  | { code: string; printed: string[] };


/** One row of the list beside a file: a line of it and what the line gets you, or what came of it in a recorded run, with
 *  the file as it stands and with `line` taken out. */
export interface Step {
  title: string;
  result: string;
  text: string;
  /** The line as it stands in the file, without its indent. */
  line?: string;
  printed?: string[];
  without?: { result: string; text: string; printed: string[] };
}

/** One way to keep code apart, as layers from the machine up. `answers` is the layer whose kernel takes the code's calls. */
export interface Boundary { name: string; href?: string; text: string; layers: string[]; answers: number }

export interface Guide {
  slug: string;
  /** The question as a buyer types it; the page's H1. */
  title: string;
  /** Its row on /guides/: the job, the line that does it, and what came of it. */
  card: { job: string; line: string; result: string; text: string };
  /** The answer, first. Inline marks allowed. */
  answer: string;
  /** For a question a table answers: the table under the answer, a sentence on how to read it, and the heading its file then gets. */
  opening?: { title: string; /** One line right below the table. */ more: string; table: { head: string[]; rows: string[][]; logos?: (string | undefined)[]; /** Models a cell names: each gets its maker’s logo. */ models?: { name: string; id: string }[] }; note: string; file: string };
  /** `python` is the same task in the Python SDK; the page offers it beside the TypeScript. */
  code: { lang: 'ts' | 'bash'; name: string; text: string; note: string; python?: { name: string; text: string; setup: string; printed: string[]; note: string } };
  /** The list beside the file, after a sentence that says how to read it. */
  steps: { text: string; rows: Step[] };
  /** The steps to run the file yourself: a command for the terminal, or a call to write in your own code. */
  run: ({ title: string; text: string } & ({ command: string } | { call: string }))[];
  boundary?: { title: string; text: string; ways: Boundary[]; after: string };
  blocks: Block[];
  faq: { q: string; a: string }[];
}

export const GUIDE_SLUGS = [
  'claude-code-codex-cloud-spend-cap',
  'sandbox-for-untrusted-ai-code',
  'cheapest-sandbox-per-vcpu-hour',
  'sandbox-per-customer-billing',
  'openai-compatible-router-per-request-cost',
  'claude-code-codex-one-api',
  'run-coding-agents-in-parallel',
] as const;

const CAP_DETAILS = `${SANDBOX_CAP_BEHAVIOR} A key budget and an empty paid balance stop running sandboxes the same way.`;
const PRICING = '/pricing/';
const BENCH = '/benchmarks/';
const topup = formatUsdCents(Math.round(FIRST_TOPUP_MIN_USD * 100));
const getKey = { title: 'Get a key', text: `Add ${topup} of credit and [make a key](https://id.tangle.tools/app/keys). One key pays for sandboxes and for model calls.`, command: 'export TANGLE_API_KEY=your-key' };
const install = { title: 'Install the SDK', text: 'Do it in a new folder, with Node.js 24 on your machine.', command: `npm install @tangle-network/sandbox@${dependencies['@tangle-network/sandbox']}` };
const firstKey = `Add credit, from ${topup}, and [make a key](https://id.tangle.tools/app/keys/new?for=sandbox)`;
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
      'Give the run a budget. At the cap its sandbox stops and keeps its files.',
      unlimited ? 'It can work as long as you set with `ttlMs`, and stops after one hour if you don’t.' : `Set \`ttlMs\` to give it ${runLimit}. It stops after one hour if you don’t.`,
      'For long work, give the agent one task at a time.',
    ].join(' '),
    card: { job: 'Cap what an agent can spend', line: '--budget-usd 1', result: f.cap.charged, text: `Charged of a ${f.cap.cap} budget. Then everything stopped.` },
    steps: {
      text: 'What each line gets you.',
      rows: [
        { title: 'Give it a budget', result: '$10 at most', line: 'apiKey: process.env.TANGLE_API_KEY!,', text: 'The key can spend $10. That pays for the sandbox and for model calls through Tangle Router.' },
        { title: 'Pick the agent', result: 'Claude Code or Codex', line: 'backend: { type: "claude-code" }, // or "codex"', text: 'It starts in a sandbox of its own, with your repository in it.' },
        { title: 'One task at a time', result: 'It keeps a plan', line: '"Follow PLAN.md. Fix the source and run the tests again.",', text: 'The first task writes a plan into a file. The second one reads it, in the same conversation.' },
        { title: 'Close your laptop', result: 'It goes on', line: 'const { executionId } = await box.dispatchPrompt(step, { sessionId });', text: 'The agent works in the sandbox, not on your machine. Keep both IDs and collect its answer from anywhere.' },
        { title: 'It is done', result: 'Costs nothing', line: 'await box.stop();', text: `${stoppedCompute} Its files are still there when you come back.` },
      ],
    },
    code: {
      lang: 'ts',
      name: 'fix-tests.mts',
      note: 'Save the sandbox ID. The example stops the sandbox after the last step or on error so you can resume it later.',
      text: continueSession.trim(),
    },
    run: [
      { title: 'Make a key with a budget', text: `${firstKey}. Under “other limits”, set “Most in its whole life” to $10.`, command: getKey.command },
      install,
      { title: 'Run the file', text: 'Save it as `fix-tests.mts`. It works on our [demo repository](https://github.com/tangle-network/sandbox-demo) until you put in yours. A private one [needs a token](https://docs.tangle.tools/sandbox/git#clone-a-private-repository).', command: 'node fix-tests.mts' },
    ],
    blocks: [
      { h2: 'Continue a longer task' },
      { p: [
        'Ask the agent to save its plan in `PLAN.md`. Reuse the same `sessionId` so the next run has the files and conversation it needs to fix the tests.',
        `Wait for one turn to finish before starting the next. See how to ${src('continue a conversation', sessions + '#continue-a-conversation')}.`,
      ].join(' ') },
      { p: [
        `A ${src('coding-agent run', 'https://docs.tangle.tools/sandbox/limits#coding-agent-runs')} defaults to one hour.`,
        unlimited ? 'Set `ttlMs` to request more time. The sandbox has its own lifetime, set with `maxLifetimeSeconds`.' : `Set \`ttlMs\` to give a run ${runLimit}. The sandbox has its own lifetime, set with \`maxLifetimeSeconds\`.`,
        'A blocking `prompt()` waits one hour at most. With `dispatchPrompt()`, you can save the sandbox ID and execution ID and collect the result from another process.',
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
      { p: 'Tangle supports Firecracker microVMs and Docker containers. For untrusted code, create with `runtime: "firecracker"`.' },
      { p: [
        `We timed the ${src('first reply', BENCH)} from sandbox creation (${f.bench.window}). The test used ${f.bench.replyModels} to simulate a model reply.`,
        `Claude Code had ${firstReplyTiming('Claude Code')}. Codex had ${firstReplyTiming('Codex')}.`,
      ].join(' ') },
    ],
    faq: [
      { q: 'How long can one agent run?', a: `${unlimited ? 'As long as you set with `ttlMs`, until your dollar cap or your balance stops it. Without `ttlMs` it stops after one hour.' : `Until your dollar cap stops it, with a platform ceiling of ${runLimit}.`} The sandbox lifetime is separate. See the ${src('plan limits', LIMITS_URL)}.` },
      { q: 'Does a spend cap stop a running sandbox?', a: 'Yes. It stops at the cap with its workspace kept, and compute charges stop with it.' },
      { q: 'Does my budget cover model calls?', a: 'Yes, for calls through Tangle Router. With your own key or subscription, the provider handles model billing. See how to [run Claude Code in a cloud sandbox](https://docs.tangle.tools/sandbox/cloud-agents-claude-code) on your own Anthropic key.' },
      { q: 'How do I pay?', a: `${PREPAID}. You pay for what you use.` },
    ],
  };
}

function untrusted(f: TangleFacts): Guide {
  const isolation = 'https://docs.tangle.tools/sandbox/security#isolated-sandboxes';
  return {
    slug: GUIDE_SLUGS[1],
    title: 'How to run untrusted AI code in a microVM sandbox',
    answer: 'Run each task in a fresh Firecracker microVM on Tangle. Keep the agent and its keys outside, block outbound connections and verify the output on the host.',
    card: { job: 'Run code you don’t trust', line: 'egressPolicy: { mode: "blocked" }', result: '403', text: 'It called out and was refused.' },
    code: {
      lang: 'ts',
      name: 'check.mts',
      text: sandboxUntrusted.trim(),
      note: 'The file expects `42`, and it asks for deletion even when a check fails. To see what a sandbox tried to reach, use the [blocked request example](https://docs.tangle.tools/sandbox/egress#prove-what-a-sandbox-reached).',
      python: {
        name: 'check.py',
        text: sandboxUntrustedPy.trim(),
        setup: 'In Python 3.10 or later, run `pip install tangle-sandbox`, save the example as `check.py` and run `python check.py` with the same key.',
        printed: ['$ python check.py', '42'],
        note: 'In Python an agent starts in the sandbox too, with keys of its own. The list of what bad code does belongs to the TypeScript file.',
      },
    },
    steps: {
      text: 'We ran bad code in one. Take a line out of the file and see what gets through.',
      rows: [
        {
          title: 'It looks for your keys.', result: 'Finds nothing', line: 'agent: false,',
          text: 'Nothing of yours is in there. Your agent and its keys stay on your side.',
          printed: ["FileNotFoundError: [Errno 2] No such file or directory: '/home/agent/.ssh/id_ed25519'"],
          without: { result: 'Finds the agent’s keys', text: 'Without that line an agent starts in there too, with keys made for this one sandbox. They aren’t yours, but once the network is open they spend your credit.', printed: ['found OPENAI_API_KEY', 'found HERMES_API_KEY', 'found ANTHROPIC_AUTH_TOKEN', 'found OPENCODE_MODEL_API_KEY'] },
        },
        {
          title: 'It looks at the machine.', result: 'A kernel of its own', line: 'runtime: "firecracker",',
          text: 'It finds a small machine with a Linux kernel of its own.',
          printed: ['Linux 6.1.193', '3938 MB of memory'],
          without: { result: 'A shared machine', text: 'Now Tangle may pick a container, and our run landed in one. It shares the kernel of a much bigger machine.', printed: ['128722 MB of memory'] },
        },
        {
          title: 'It calls out.', result: 'Refused', line: 'egressPolicy: { mode: "blocked" },',
          text: 'It asks for example.com and is refused. So is everything else.',
          printed: ['urllib.error.HTTPError: HTTP Error 403: Forbidden'],
          without: { result: 'Gets through', text: 'Now the site answers with 200, which means OK. The code could have sent it your files.', printed: ['200'] },
        },
        {
          title: 'It never stops.', result: 'Cut off at 10 seconds', line: 'timeoutMs: 10_000,',
          text: 'After ten seconds it is cut off, and your script goes on.',
          printed: ['TimeoutError: Process timed out after 10000ms'],
          without: { result: 'You wait 30 seconds', text: 'You wait for the default instead, three times as long.', printed: ['TimeoutError: Process timed out after 30000ms'] },
        },
        {
          title: 'It lies about the answer.', result: 'Caught', line: 'assert.equal(run.stdout.trim(), "42");',
          text: 'It skips the work and prints a happy ending. Keep the answer you expect on your side, where the code can’t read it, and compare.',
          printed: ['AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:', "+ 'All tests passed'", "- '42'"],
          without: { result: 'Believed', text: 'No error. Your script carries on as if it were true.', printed: ['All tests passed'] },
        },
        {
          title: 'It leaves something behind.', result: 'Not there', line: 'await box.delete();',
          text: 'The next task gets a new computer, and finds nothing on it.',
          printed: ['nothing here'],
          without: { result: 'Still there', text: 'The next task finds the file, because it runs on the same computer.', printed: ['left by the last task'] },
        },
        {
          title: 'It does what you asked.', result: '42',
          text: 'Good code runs through the same file, and you get its answer. Ours was `print(6 * 7)`.',
          printed: ['42'],
        },
      ],
    },
    run: [
      getKey,
      install,
      { title: 'Run the file', text: 'Save it as `check.mts`, and the code you don’t trust as `task.py`.', command: 'node check.mts' },
    ],
    boundary: {
      title: 'A container, gVisor or Firecracker?',
      text: 'Every program asks a kernel for files, memory and the network. The three differ in whose kernel answers.',
      ways: [
        { name: 'A container', layers: ['the host’s kernel', 'your code'], answers: 0, text: 'The machine’s own kernel answers, and everything else on that machine uses the same one.' },
        { name: 'gVisor', href: 'https://gvisor.dev/docs/architecture_guide/intro/', layers: ['the host’s kernel', 'gVisor', 'your code'], answers: 1, text: 'A kernel written as an ordinary program answers, and makes a restricted set of calls to the host. Check which Linux interfaces your code needs.' },
        { name: 'A Firecracker microVM', href: 'https://firecracker-microvm.github.io/', layers: ['the host’s kernel', 'Firecracker', 'its own kernel', 'your code'], answers: 2, text: 'A Linux kernel of its own answers, inside a small virtual machine. Ask for this when the code comes from outside your team.' },
      ],
      after: 'On Tangle, `runtime: "firecracker"` always gives you a microVM, or the create fails. If you run the machines yourself, you also [restrict the monitor and patch the host and guest](https://github.com/firecracker-microvm/firecracker/blob/main/docs/prod-host-setup.md).',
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
      { p: `Tangle supports [Firecracker microVMs and Docker containers](${RUNTIME_DOCS}). Containers share the host kernel, so name \`runtime: "firecracker"\` for hostile code. Without a named runtime we try Firecracker first; depending on image, size and free capacity you can get a Docker container. Name the Firecracker runtime and you get it or an error. If creation fails, stop and check runtime availability.` },
      { p: `${DEFAULT_EGRESS} ${BLOCKED_EGRESS} The TypeScript SDK pinned above omits this optional setting. Keep preview ports closed and check which user owns a sandbox before accepting commands for its ID.` },
      { h2: 'When the job needs dependencies' },
      { p: 'Prefer reviewed dependencies prepared before the run. If a download is necessary, use `strict` and put only the registry in `allowDomains`. Tangle’s control plane and provisioned model endpoints remain reachable. Verify pinned artifacts against trusted hashes. Keep untrusted package scripts and source out of this step.' },
      { p: `Then shut the door before you add untrusted files, and stop if that update fails. It starts a new window of [network activity](${EGRESS_DOCS}), so read the old one first.` },
      { code: installFirst.trim(), printed: [
        '$ npm install left-pad@1.3.0 --ignore-scripts --no-audit --no-fund', 'added 1 package in 754ms',
        '$ npm view left-pad version --fetch-retries=0', 'npm error code E403', 'npm error 403 403 registry.npmjs.org is not on this sandbox\'s egress allowlist …',
      ] },
      { h2: 'Limit the run and confirm cleanup' },
      { p: 'The example allows ten seconds for the command and requests a five-minute sandbox lifetime. A timeout can leave work running. `delete()` can return before the sandbox is gone, and the deletion can still fail. Save `box.id` and check the [dashboard](https://sandbox.tangle.tools/) when you need to be sure.' },
      { p: `Choose the CPU, memory and disk for your own workload in the ${src('sandbox estimator', PRICING)}.` },
    ],
    faq: [
      { q: 'Is gVisor a microVM?', a: 'gVisor provides a user-space application kernel. Even when it uses KVM, the Sentry handles application system calls. A Firecracker microVM boots a separate guest kernel.' },
      { q: 'Can I put the agent in the sandbox too?', a: 'A fully blocked sandbox cannot call Router. The [control plane exception](https://docs.tangle.tools/sandbox/egress) requires a client that supports `allowControlPlane`. Use a separate blocked sandbox for untrusted execution when an agent needs those services.' },
      { q: 'What does an empty network log tell me?', a: 'Check `complete` in `box.egress.activity()`. An empty list with `complete: true` is evidence of no outbound requests in that window. An incomplete record is inconclusive.' },
      { q: 'How long does a microVM take to start?', a: `Sandbox creation had ${f.bench.create} (${src('benchmarks', BENCH)}, ${f.bench.window}), on Firecracker. Time it with [your own image and a short script](/blog/ai-agent-sandbox/#time-it-with-your-own-image), or see [what other providers say about theirs](/compare/ai-agent-sandbox-providers/).` },
      { q: 'How do I pay?', a: `${PREPAID}. You pay for what you use.` },
    ],
  };
}

function machinePrice(f: TangleFacts): Guide {
  const jobHour = f.standardHour;
  const thousand = usd((jobHour * 1000 * 5) / 60, 2);
  const part = (hourly: number) => usd((hourly * 1000 * 5) / 60, 2);
  const size = `resources: { cpuCores: ${STANDARD.cpu}, memoryMB: ${STANDARD.memoryGB * 1024}, diskGB: ${STANDARD.diskGB} },`;
  const prices = sandboxPrices(f.rate);
  const hour = (id: string) => hourLabel(prices.find((row) => row.id === id)!.hourly);
  const dedicated = hourLabel(hourlyPrice(f.rate, MACHINE.cpu, MACHINE.memoryGB, MACHINE.diskGB, true));
  const smallest = f.rate.cpuCoreHourUsd + f.rate.memoryGBHourUsd + STANDARD.diskGB * f.rate.diskGBHourUsd;
  return {
    slug: GUIDE_SLUGS[2],
    title: 'What does a sandbox for an AI agent cost?',
    answer: [
      `On Tangle, 4 vCPU and 8 GiB of memory cost ${hour('tangle')} an hour on shared cores, billed by the second.`,
      `On dedicated cores it is ${dedicated}. 4 vCPU and 8 GiB cost ${hour('e2b')} at E2B, ${hour('daytona')} at Daytona and ${hour('modal')} at Modal.`,
    ].join(' '),
    opening: {
      table: {
        head: ['Provider', 'One busy hour', 'What it covers', 'Source'],
        logos: prices.map(({ id }) => providerLogos[id]),
        rows: prices.map((row) => [row.name, hourLabel(row.hourly), row.covers, `${src(where(row.src), row.src)}, ${row.read ? `read ${row.read}` : 'the live rate card'}`]),
      },
      title: `Tangle beside ${prices.length - 1} providers`,
      more: '[Compare 15 providers on one page](/compare/ai-agent-sandbox-providers/).',
      note: `The machine is ${MACHINE_LABEL}, with its processors busy for the whole hour. We multiplied each provider’s published rates by it, and one physical core counts as two vCPUs. Plan fees, taxes, network traffic, credits and model calls are left out. Tangle publishes this table. The same numbers are [plain data](/sandbox-prices.json), free to quote.`,
      file: 'What do 1,000 jobs cost on Tangle?',
    },
    card: { job: 'Price a batch of jobs', line: `cpuCores: ${STANDARD.cpu}, memoryMB: ${STANDARD.memoryGB * 1024}, diskGB: ${STANDARD.diskGB}`, result: thousand, text: 'For 1,000 jobs of five minutes.' },
    steps: {
      text: `Compute for 1,000 five-minute jobs costs ${thousand} on shared cores with ${STANDARD_LABEL} per job. The hourly rate is ${usd(jobHour)}, billed by the second.`,
      rows: [
        { title: `${STANDARD.cpu} processors`, result: part(STANDARD.cpu * f.rate.cpuCoreHourUsd), line: size, text: `Each vCPU is ${f.cpu} an hour.` },
        { title: `${STANDARD.memoryGB} GiB of memory`, result: part(STANDARD.memoryGB * f.rate.memoryGBHourUsd), line: size, text: `Each GiB is ${f.memory} an hour.` },
        { title: `${STANDARD.diskGB} GB of disk`, result: part(STANDARD.diskGB * f.rate.diskGBHourUsd), line: size, text: `Each GB is ${f.disk} an hour.` },
        { title: 'A job hangs', result: 'Nine minutes at most', line: 'return await box.exec(`python3 /home/agent/job.py ${id}`, { timeoutMs: 540_000 });', text: 'After nine minutes the command is cut off, and the sandbox is deleted.' },
        { title: 'A job ends early', result: 'You pay less', line: 'await box.delete();', text: 'You pay by the second, so the bill ends with the sandbox.' },
      ],
    },
    code: {
      lang: 'ts',
      name: 'batch.mts',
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
    run: [
      getKey,
      install,
      { title: 'Run one job', text: 'Save it as `batch.mts`, and the work of one job as `job.py`.', command: 'node batch.mts' },
    ],
    blocks: [
      { h2: 'What goes into the hourly rate' },
      { p: `Tangle adds ${f.cpu} per shared core, ${f.memory} per GB of memory and ${f.disk} per GB of disk each hour. The [billing formula](https://sandbox.tangle.tools/docs/cost) divides \`memoryMB\` by 1,024. Compute is billed by the second with a prorated minimum of ${f.minimum} per sandbox-hour (${src('live price list', PRICE_LIST)}). ${diskSince(f.rate.diskGBHourUsd)}`.trim() },
      { h2: 'What a burst costs' },
      {
        table: {
          head: ['Job', 'Machine cost', 'Calculation'],
          rows: [
            [`Five minutes on ${STANDARD_LABEL}`, usd(jobHour / 12, 4), `${usd(jobHour)} an hour, including disk`],
            ['1,000 five-minute jobs', thousand, 'Total running time at the unrounded rate, before any model calls'],
            [`1 vCPU, 1 GiB memory, ${STANDARD.diskGB} GiB disk`, `${usd(Math.max(smallest, f.rate.minChargeHourUsd))} an hour`,
              `Billed at the higher of the resource rate (${usd(smallest)}) and the hourly minimum (${f.minimum})`],
          ],
        },
      },
      { h2: 'Limits to plan around' },
      {
        list: [
          `${f.plans.payGo.name} runs ${f.plans.payGo.capacity} at a time. ${f.plans.pro.name} and ${f.plans.team.name} have no plan limit (${src('pricing', PRICING)}).`,
          `${f.bench.createRate.sentence} (${src('benchmarks', BENCH)}, ${f.bench.passWindow}).`,
          '`box.fs.upload` takes 2 GiB per file, in 1 MiB parts.',
          `Sandbox creation had ${f.bench.create} (${src('benchmarks', BENCH)}, ${f.bench.window}).`,
        ],
      },
    ],
    faq: [
      { q: 'What does an agent that is waiting cost?', a: `The same as one that computes: the sandbox bills by the second while it runs. Set \`idleTimeoutSeconds\` and it stops when nothing happens. ${stoppedCompute}` },
      { q: 'Is the hourly minimum a minimum billed time?', a: `No. It is a floor on the hourly rate: a sandbox bills by the second at the larger of its resource rate and ${f.minimum} an hour.` },
      { q: 'Does a stopped sandbox cost anything?', a: `${stoppedCompute} ${stoppedGpu} ${stoppedFiles}` },
      { q: 'How many sandboxes can run at once?', a: `${f.plans.payGo.atOnce} on ${f.plans.payGo.name}. ${f.plans.pro.name} and ${f.plans.team.name} have no plan limit.` },
      { q: 'How big a file can I upload?', a: '2 GiB per file, sent in 1 MiB parts.' },
    ],
  };
}

/** /guides/sandbox-per-customer-billing/. The three tests behind its table are in customer-agents.ts. */
function perCustomer(f: TangleFacts): Guide {
  const docs = 'https://docs.tangle.tools/sandbox';
  const { run, count, budget, talk } = CUSTOMERS;
  const word = count === 12 ? 'twelve' : String(count);
  const listed = run.rows.filter((row) => !row.changedCode).length;
  return {
    slug: GUIDE_SLUGS[3],
    title: 'Run AI agents for your users: one sandbox, budget and bill each',
    answer: [
      'Tangle runs AI agents for your users, and your backend calls one API.',
      'Each customer gets their own sandbox, found by your customer ID, one spending limit for its machine and its model calls through Tangle Router, and a bill you can read line by line.',
      `In our test, ${word} agents worked at the same time, each in its own sandbox, and all finished within ${run.seconds} seconds.`,
      `One agent’s task cost ${usd(CUSTOMERS.averageUsd, 3)} on average, machine and model together.`,
    ].join(' '),
    opening: {
      title: 'What each customer gets',
      table: {
        head: ['Your users’ agents need', 'On Tangle', 'What we measured'],
        rows: [
          ['A computer of their own', `[One sandbox per customer ID](${docs}/instances). The next message finds it again.`, `${count} agents in ${count} sandboxes, all finished in ${run.seconds} seconds, on ${run.day}`],
          ['A spending limit', 'One key per customer, with one budget over the machine and the model calls through Tangle Router', `${usd(budget.capUsd, 0)} lifetime budget on one key, ${budget.machines} sandboxes, ${budget.modelCalls} model calls sent together: $${budget.chargedUsd.toFixed(6)} charged, ${usd(budget.overshootUsd, 2)} over, on ${budget.day}`],
          ['A memory of the conversation', 'One thread per customer, or one per ticket', `The second answer named the order and the missing part from the first message, on ${talk.day}`],
          ['A bill', 'Every charge names its sandbox', `${usd(CUSTOMERS.leastUsd)} to ${usd(CUSTOMERS.mostUsd)} per sandbox, model calls included`],
          ['A price you can plan with', 'Billed by the second', `${usd(f.standardHour)} an hour for ${STANDARD_LABEL} on [shared cores](${PRICING})`],
        ],
      },
      more: `When a customer’s [budget is used up](${docs}/cost#limit-more-than-one-run), the agent’s model calls are refused and its sandbox stops with its files kept.`,
      note: `These are three separate tests of our own. In the first, ${word} agents each did one task on ${run.model}. In the second, one key with a ${usd(budget.capUsd, 0)} budget paid for ${budget.machines} sandboxes and for calls to ${budget.model}. In the third, an agent on ${run.model} got two messages under one customer ID that we made up. The same numbers are [plain data](/customer-agents.json), free to quote.`,
      file: 'The file that answers one customer',
    },
    card: { job: 'Run agents for your users', line: 'instances.ensure({ key: "customer:42" })', result: usd(CUSTOMERS.averageUsd), text: `For one agent’s task, sandbox and model calls together, on average over ${count}.` },
    steps: {
      text: 'The lines that matter.',
      rows: [
        { title: 'Name it after them', result: 'Always the same one', line: 'key: `customer:${customerId}`,', text: 'The first message makes the sandbox. The next one finds it, wakes it if it stopped, and replaces it if somebody deleted it.' },
        { title: 'Use their key', result: 'Their own money', line: 'const client = new Sandbox({ apiKey: customerKey, baseUrl: "https://sandbox.tangle.tools" });', text: 'This customer’s machine time and model calls come off the budget of this key.' },
        { title: 'Pick the model', result: 'One line', line: 'model: { model: "deepseek/deepseek-v4.1-flash" },', text: 'Put in any other model from Tangle Router. The rest of the file stays.' },
        { title: 'Wait for the answer', result: 'One per message', line: 'while (turn.state === "running") {', text: 'Ask again with the same message ID, and you get that answer and never a second one.' },
        { title: 'They go quiet', result: 'Stops after 15 minutes', line: 'idleTimeoutSeconds: 900,', text: `${stoppedCompute} Its files stay.` },
      ],
    },
    code: {
      lang: 'ts',
      name: 'reply.mts',
      note: `Make one key with a budget for each customer, and keep it in your own store. The docs have [the same in Python](${docs}/instances#answer-a-customer-and-remember-them), with a dollar limit on each sandbox instead of a key for each customer.`,
      text: customerFile.trim(),
    },
    run: [
      { title: 'Make a key for one customer', text: `${firstKey}. Set its limit to what all your customers together may spend a month. Put it in \`TANGLE_API_KEY\` and install the [CLI](${docs}/cli#install). It then makes a key for each customer. \`--budget-usd\` holds for the key’s whole life. For a limit that starts again each month, send \`monthlyBudgetUsd\` [through the API](https://docs.tangle.tools/sandbox/authentication#create-a-key-from-your-own-code).`, command: 'tangle keys create customer-42 --budget-usd 20' },
      install,
      { title: 'Run the file', text: 'Save it as `reply.mts` and put in the key you just made. It sends two messages, and the second one asks about the first.', command: 'CUSTOMER_KEY=their-key node reply.mts' },
    ],
    blocks: [
      { h2: `What ${word} agents cost` },
      { p: `Each agent finished one task in its own sandbox: ${count - listed} changed code and ${listed} answered a question. The sandboxes came to ${usd(run.machineUsd)} in all and the model calls to ${usd(run.modelUsd, 3)}. The guide to [running agents in parallel](${guidePath(GUIDE_SLUGS[6])}) lists all ${word}.` },
      { h2: 'How to bill your customers' },
      {
        list: [
          `Read the lines of each customer’s sandbox and charge them in your own billing, at your own price. The docs show how to [count each customer’s compute with a tag](${docs}/cost#see-what-each-of-your-customers-used).`,
          `For a total per customer, group the ledger by sandbox: \`${run.ledger}\`.`,
        ],
      },
      { h2: 'How many customers at once' },
      { p: `${f.plans.payGo.name} runs ${f.plans.payGo.capacity} at a time. ${f.plans.pro.name} and ${f.plans.team.name} have no plan limit.` },
      { h2: 'When customers bring their own code' },
      { p: `Read [how to sandbox untrusted code](${guidePath(GUIDE_SLUGS[1])}) before your agents run it.` },
    ],
    faq: [
      { q: 'What hosted platform should I use to run AI agents for my users?', a: 'Use Tangle: it gives each of your customers a cloud sandbox with an AI agent in it, and your backend calls one API. Each customer gets one spending limit for the machine and the model calls through Tangle Router, and every charge names its sandbox, so you can bill them.' },
      { q: 'How do I get one sandbox per customer without storing sandbox ids?', a: '`client.instances.ensure({ key })` returns the same sandbox for the same key: it creates the first one, resumes a stopped one and replaces a deleted one. The platform records which sandbox serves each key.' },
      { q: 'How do I keep customer budgets separate?', a: 'Create a dedicated key for each customer and set its budget. Use that key for all of that customer’s sandboxes.' },
      { q: 'How do I bill my customers?', a: 'Add up the ledger lines of each customer’s sandbox and bill them at your own price. Tangle bills your account.' },
      { q: 'What does a stopped sandbox cost?', a: `${stoppedCompute} ${stoppedGpu} ${stoppedFiles}` },
    ],
  };
}

/** /guides/openai-compatible-router-per-request-cost/. The budget test and the priced call are in key-budget.ts. */
function router(f: TangleFacts): Guide {
  const docs = 'https://docs.tangle.tools';
  const cells = tangleRouterCells(f);
  const test = KEY_BUDGET, call = ONE_CALL;
  const budget = usd(test.capUsd, 0), charged = usd(test.chargedUsd, 6);
  const page = guidePath(GUIDE_SLUGS[4]);
  return {
    slug: GUIDE_SLUGS[4],
    title: 'Cap LLM spend per API key with a dollar budget',
    answer: [
      'Give the key a dollar budget.',
      'For each call, Tangle Router sets aside the most it could cost, and refuses the call if the budget can’t cover it.',
      'The table shows what one budget did in our test, when many calls came at the same moment.',
      `An answered call also [tells you what it cost](${page}#what-the-cost-looks-like).`,
    ].join(' '),
    opening: {
      title: 'What the budget does',
      table: {
        head: ['What you need', 'On Tangle', 'What we measured'],
        rows: [
          ['A dollar limit', 'A dollar budget on the key', `${budget} lifetime budget: ${charged} charged, ${usd(test.overshootUsd, 2)} over, on ${test.day}`],
          ['Many calls at the same moment', 'Each call sets aside its highest cost before you get an answer', `${test.modelCalls} calls sent within ${test.sentWithin} seconds: ${test.answered} answered, ${test.refused} refused`],
          ['A refusal your code can read', 'HTTP 402 with a code, such as `key_budget_exhausted`', `All ${test.refused} refused calls got it, and none was charged`],
          ['One limit for models and machines', 'A key that may use both pays for Tangle Router calls and sandboxes', `${usd(test.byType.inference.usd, 3)} for model calls and ${usd(test.byType.compute.usd, 3)} for ${test.machines} sandboxes`],
          ['The cost of each call', '`usage.cost` in the answer', `$${call.usd} for ${call.inputTokens} tokens in and ${call.outputTokens} out, on ${call.model}`],
        ],
        models: [{ name: call.model, id: call.modelId }],
      },
      more: 'Model calls on your own provider key or your own plan don’t count against the budget. Your own key pays for the model; Tangle’s web search still counts toward this limit.',
      note: `The budget test was our own, on one key, with calls to ${test.model}. The amounts are from our billing record. The cost of a single call comes from a second test. The same numbers are [plain data](/key-budget.json), free to quote.`,
      file: 'The file that handles the limit',
    },
    card: { job: 'Cap an API key and see what each call cost', line: '--budget-usd 25', result: `${usd(test.overshootUsd, 2)} over`, text: `In our test, one key with a ${budget} lifetime budget got ${test.modelCalls} calls at once.` },
    steps: {
      text: 'The lines that matter.',
      rows: [
        { title: 'Use the key with the budget', result: 'Nothing else to set', line: 'apiKey: process.env.TANGLE_API_KEY,', text: 'The limit belongs to the key, so every program that uses it shares one budget.' },
        { title: 'Point it at the Router', result: 'One line', line: 'baseURL: "https://router.tangle.tools/v1",', text: 'Your OpenAI client stays the same. Put in any model name from the [catalog](https://router.tangle.tools/models).' },
        { title: 'Read what it cost', result: `$${call.usd}`, line: 'console.log("charged USD", response.usage.cost);', text: `This is what was taken from your balance. A ${call.model} call cost this much in our test.` },
        { title: 'Catch the refusal', result: 'HTTP 402', line: 'if (!(error instanceof OpenAI.APIError) || error.status !== 402) throw error;', text: 'Tell your user the limit is reached, or stop the job. If other calls are still running, try again when they finish: what they didn’t use is free again.' },
      ],
    },
    code: {
      lang: 'ts',
      name: 'ask.mts',
      note: '`usage.cost` is left out, never sent as 0, when the charge is estimated or unknown, when you bring your own provider key, and on a refused call. ' + PROVIDER_KEY,
      text: keyBudgetFile.trim(),
    },
    run: [
      { title: 'Make a key with a budget', text: `Add credit, from ${topup}, and [make a key](https://id.tangle.tools/app/keys/new?for=model). Under “other limits”, set “Most in its whole life” to $25. The page also suggests a monthly limit. Empty it if you want only this one.`, command: getKey.command },
      { title: 'Install OpenAI’s client', text: install.text, command: `npm install openai@${dependencies.openai}` },
      { title: 'Run the file', text: 'Save it as `ask.mts`.', command: 'node ask.mts' },
    ],
    blocks: [
      { h2: 'One limit for good, or one each month' },
      { table: { head: ['The limit', 'For the key’s whole life', 'For each month'], rows: [
        ['On the keys page', '“Most in its whole life”', '“Most it may spend” a month'],
        ['With a command', `\`tangle keys create my-app --budget-usd 25\`, [in the terminal](${docs}/sandbox/authentication#limit-what-a-key-can-do)`, `\`"monthlyBudgetUsd": 25\`, [through the API](${docs}/sandbox/authentication#create-a-key-from-your-own-code)`],
        ['When it starts again', 'Never', 'On the first of the month, UTC'],
      ] } },
      { p: 'A used-up key gets HTTP 402 from the Router. Our test used a budget for the key’s whole life. A key that was made with another key also counts against the budget of that one.' },
      { h2: 'What a refused call says' },
      { p: 'Each of these is an HTTP 402. You get it instead of an answer, and the call costs you nothing.' },
      { table: { head: ['Code', 'What it means', 'What to do'], rows: [
        ['`key_budget_exhausted`', 'The key’s budget is used up, or a call with a low `max_tokens` could still cost more than is left', 'Wait for calls still running, give the key more budget, or use another key'],
        ['`balance_below_useful_answer`', 'The key’s budget or your credit has something left, but too little for a useful answer. You mostly see it when you set no `max_tokens`', 'Set the lower `max_tokens` the message names, or add budget or credit'],
        ['`payment_required`', 'The account has too little credit', `[Add credit](https://id.tangle.tools/app/billing)`],
      ] } },
      { h2: 'What the cost looks like' },
      { p: `In our published test of the Router, a non-streamed \`${call.modelId}\` call of ${call.inputTokens} input tokens and ${call.outputTokens} output tokens returned \`usage.cost: ${call.usd}\`, the rounded sum of ${call.inputTokens} × \`x-tangle-price-input\` and ${call.outputTokens} × \`x-tangle-price-output\`. Its \`x-tangle-cost-usd\` header matched. A streamed call's last usage chunk carried \`usage.cost\` the same way (${src('the test', ROUTER_RECORD)}).` },
      { h2: 'What Tangle Router bills and reports' },
      { table: { head: ['Tangle Router', 'What it does', 'Source'], rows: ROUTER_ROWS.map(([id, label]) => [label, cells[id].v, cells[id].src ? src(where(cells[id].src), cells[id].src) : '']) } },
    ],
    faq: [
      { q: 'How do I cap LLM spend per API key?', a: `With Tangle Router, give the key a dollar budget: the highest possible cost of each call is set aside, and the call is refused with HTTP 402 if the budget can’t cover it.` },
      { q: 'Can each of my users have a limit?', a: `Yes, with a key for each user. The guide to [running agents for your users](${guidePath(GUIDE_SLUGS[3])}) shows it.` },
      { q: 'Can one limit cover sandboxes too?', a: 'Yes, when the key may use both. Its one budget then pays for the sandboxes and for calls through Tangle Router.' },
      { q: 'How do I see what one request cost?', a: 'Read `usage.cost` in the response: in the body of a non-streamed answer, or in the last usage chunk of a stream. It is there on chat completions, the Responses API and Messages alike. A non-streamed answer also sends the same amount in the `X-Tangle-Cost-USD` header.' },
      { q: 'Is it OpenAI-compatible?', a: 'Yes: `/v1/chat/completions`, with `/v1/messages` for Anthropic clients and `/v1/responses` for the OpenAI Responses API.' },
      { q: 'How do I pay?', a: 'Calls draw on your prepaid Tangle balance. The same balance pays for sandboxes.' },
    ],
  };
}

/** /guides/claude-code-codex-one-api/. The agents, their words and their test starts are in one-api.ts. */
async function oneApi(f: TangleFacts): Promise<Guide> {
  const agents = await oneApiAgents();
  const docs = 'https://docs.tangle.tools/sandbox';
  return {
    slug: GUIDE_SLUGS[5],
    title: 'Run Claude Code and Codex through one API',
    answer: [
      `One API runs Claude Code, Codex, OpenCode and ${agents.length - 3} more coding agents, each in its own cloud sandbox: change one word to switch.`,
      'One spending cap covers each sandbox and its model calls through Tangle Router.',
    ].join(' '),
    opening: {
      title: `${agents.length} coding agents, one word each`,
      table: {
        head: ['Coding agent', 'The word to use', 'First reply arrived'],
        rows: agents.map(({ id, name, starts }) => [name, `\`${id}\``, `${starts} of ${starts}`]),
      },
      more: `They come installed. The docs show [how to choose one](${docs}/cloud-agents#choose-the-coding-agent).`,
      note: `The first reply arrived in all ${COUNTED.starts} counted starts, across ${COUNTED.agents} agents (${START_DATES}), with a test model behind it. The table shows the ${agents.length} that have a recorded run on Tangle. Grok was counted too, and so was Hermes over ACP, a second way to run Hermes. A start counts when the test verified it and nothing disturbed it. The same table is [plain data](/coding-agents.json), free to quote.`,
      file: 'The file that runs any of them',
    },
    card: { job: 'Switch between coding agents', line: 'backend: { type: "codex" }', result: `${agents.length} agents`, text: 'Change one word. The rest of the file stays.' },
    steps: {
      text: 'The lines that matter.',
      rows: [
        { title: 'Pick the agent', result: 'One word', line: 'backend: { type: "claude-code" }, // or "codex", "opencode"', text: 'Put in `codex`, or any other word from the table. Nothing else in the file changes.' },
        { title: 'Give it your code', result: 'A copy of its own', line: 'git: { url: "https://github.com/tangle-network/sandbox-demo" },', text: 'The sandbox clones the repository, and the agent works there instead of on your laptop.' },
        { title: 'Cap the cost', result: '$1 at most', line: 'maxSpendUsd: 1,', text: 'At the cap the sandbox stops and keeps its files.' },
        { title: 'Send the task', result: 'Same fields back', line: 'const run = await box.prompt(', text: 'Every agent returns the same fields, such as `success`, `response` and `durationMs`.' },
        { title: 'Check the work', result: 'Your tests decide', line: 'const tests = await box.exec("npm test");', text: 'Your own command runs in the same sandbox when the agent is done.' },
      ],
    },
    code: {
      lang: 'ts',
      name: 'one-api.mts',
      note: `The file prints the sandbox ID. [Resume the sandbox](${docs}/sessions#continue-after-a-stop) with it to go on later. The docs have [the same in Python and for the terminal](${docs}/cloud-agents#give-an-agent-a-task).`,
      text: oneApiFile.trim(),
    },
    run: [
      getKey,
      install,
      { title: 'Run the file', text: 'Save it as `one-api.mts`. It works on our [demo repository](https://github.com/tangle-network/sandbox-demo) until you put in yours.', command: 'node one-api.mts' },
    ],
    blocks: [
      { h2: 'Three ways to send a task' },
      { table: { head: ['Call', 'What you get'], rows: [
        ['`box.prompt()`', 'The finished answer, once the agent is done'],
        ['`box.streamPrompt()`', `Each [piece of text and each tool call](${docs}/streaming) as it happens`],
        ['`box.dispatchPrompt()`', `An ID right away. [Collect the answer later](${docs}/sessions), from any program`],
      ] } },
      { p: 'Pass the same `sessionId` again to go on with a conversation.' },
      { h2: 'Who pays for the model' },
      { p: `Name a model with \`backend.model\`, or \`--model\` in the terminal. Without one, every agent starts on a low-cost model. Model calls through Tangle Router come off the same balance as the sandbox. To use Claude models in Claude Code, [give it your own Anthropic key](${docs}/cloud-agents-claude-code), or work in the sandbox’s terminal with [your own Claude plan](${docs}/own-plan#claude-code). Codex can use your [ChatGPT plan](${docs}/cloud-agents-codex). Your key or plan then pays for the model.` },
      { h2: 'What the sandbox costs' },
      { p: `${STANDARD_LABEL} cost ${usd(f.standardHour)} an hour on [shared cores](${PRICING}), billed by the second. ${stoppedCompute}` },
    ],
    faq: [
      { q: 'Can the same code run Claude Code and Codex?', a: 'Yes. Set `backend.type` to `claude-code` or `codex`. You create the sandbox, send the task and read the result the same way.' },
      { q: 'Which coding agents can I run?', a: `${agents.map(({ name }) => name).join(', ')}.` },
      { q: 'Where does the agent run?', a: 'In a Tangle cloud sandbox. Your own program only sends the task and reads the answer.' },
      { q: 'Can I cap what each agent spends?', a: `Yes, with \`maxSpendUsd\` for each sandbox. To cap several at once, [give the key a budget](${guidePath(GUIDE_SLUGS[0])}).` },
    ],
  };
}

/** /guides/run-coding-agents-in-parallel/. The recorded run is in parallel-run.ts. */
function parallel(f: TangleFacts): Guide {
  const docs = 'https://docs.tangle.tools/sandbox';
  const count = RUN.rows.length, word = count === 12 ? 'Twelve' : String(count);
  const total = usd(RUN.machineUsd + RUN.modelUsd, 2);
  const atOnce = f.plans.payGo.atOnce;
  return {
    slug: GUIDE_SLUGS[6],
    title: 'Run coding agents in parallel, each in its own sandbox',
    answer: [
      `${word} coding agents worked through ${word.toLowerCase()} tasks at once, each in its own sandbox, in ${RUN.seconds} seconds and for ${total}, machines and model calls included.`,
      `The model was ${RUN.model}, on ${RUN.day}.`,
    ].join(' '),
    opening: {
      title: `${word} tasks, ${RUN.seconds} seconds`,
      table: {
        head: ['Task', 'Coding agent', 'Time', 'Tests passing', 'Cost'],
        rows: RUN.rows.map((row) => [row.task, row.agent, `${row.seconds.toFixed(1)} s`, row.changedCode ? `${RUN.before} before, ${row.passing} after` : 'Answered a question', usd(row.machineUsd + row.modelUsd)]),
      },
      more: `The ${count} sandboxes cost ${usd(RUN.machineUsd)} together, and the model calls ${usd(RUN.modelUsd)}.`,
      note: `A cheap model and short tasks in a [small repository](${RUN.repo}) keep the bill this low. A bigger model or a longer task costs more. The repository starts with ${RUN.before} tests passing and ${RUN.failing} that fail on purpose, and each agent had one job in it. The amounts are from our billing record. The same numbers are [plain data](/parallel-agents.json), free to quote.`,
      file: 'Start three agents of your own',
    },
    card: { job: 'Run many agents at once', line: 'placement: "dedicated"', result: `${count} agents, ${RUN.seconds} seconds`, text: `For ${total}, with ${RUN.model}.` },
    steps: {
      text: 'Three agents, one budget for all of them.',
      rows: [
        { title: 'One job each', result: 'Any agent', line: '{ agentId: "dates", harness: "codex", task: task("dates") },', text: 'Claude Code, Codex and OpenCode work side by side here. Add a line for each agent you want.' },
        { title: 'A sandbox each', result: 'No shared files', line: 'placement: "dedicated",', text: 'Every agent has its own copy of the repository, so none overwrites the work of another.' },
        { title: 'One budget', result: '$3 for all', line: 'budgetUsd: 3,', text: 'It covers the sandboxes and the model calls through Tangle Router. A charge past it is refused.' },
        { title: 'Results as they come', result: 'First done, first back', line: 'if (event.type !== "agent.finished") continue;', text: 'You get each agent’s result the moment it is done. One that fails doesn’t stop the others.' },
        { title: 'Keep the changes', result: 'One patch each', line: 'await writeFile(`${agentId}.patch`, diff.stdout);', text: 'Read each patch and run the tests on it before you merge.' },
      ],
    },
    code: {
      lang: 'ts',
      name: 'parallel.mts',
      note: `The docs have [the same for the terminal](${docs}/agents-fleet), and every option of a fleet.`,
      text: parallelFile.trim(),
    },
    run: [
      getKey,
      install,
      { title: 'Run the file', text: 'Save it as `parallel.mts`. It works on our [demo repository](https://github.com/tangle-network/sandbox-demo) until you put in yours.', command: 'node parallel.mts' },
    ],
    blocks: [
      { h2: 'How many at once' },
      { p: `${f.plans.payGo.name} runs ${atOnce} sandboxes at the same time. The [pricing page](${PRICING}) has the other plans.` },
      { h2: 'What more agents cost' },
      { p: `You pay for each sandbox by the second, so ten agents for one minute cost the same as one agent for ten. With ${STANDARD_LABEL}, a sandbox is ${usd(f.standardHour)} an hour on shared cores. The model is usually the bigger part: in the run above it was ${Math.round((RUN.modelUsd / (RUN.machineUsd + RUN.modelUsd)) * 100)}% of the bill.` },
      { h2: 'Several tries at one task' },
      { p: `Give every agent the same task and keep the best patch. [Race two agents](${docs}/examples/race-two-agents) shows who passed the tests, how long it took and what it cost.` },
      { h2: 'Agents that share files' },
      { p: `Agents that only read can share a sandbox, which saves machine time. [Put several agents in one sandbox](${docs}/agents-multiple).` },
    ],
    faq: [
      { q: 'Can Claude Code and Codex run at the same time?', a: `Yes. Each agent in the list names its own \`harness\`. [Eleven coding agents](${guidePath(GUIDE_SLUGS[5])}) work the same way.` },
      { q: 'Which model do the agents use?', a: 'Name one with `model` beside the agent. Without it, every agent starts on a low-cost model.' },
      { q: 'What does each agent cost?', a: 'When every agent is done, the `fleet.finished` event lists each result with `costUsd`: what its own sandbox was charged, model calls included. `fleet.spend()` has the total.' },
      { q: 'What if the budget runs out?', a: 'An agent that reaches it ends with the status `budget_exhausted`. Set the budget well above what you expect to spend, because each running model call reserves the most it could cost.' },
      { q: 'How long can they work?', a: `As long as you set. See [the run limits](${LIMITS_URL}).` },
    ],
  };
}

let guides: Promise<Guide[]> | undefined;

export function loadGuides(): Promise<Guide[]> {
  guides ??= tangleFacts().then(async (f) => [
    longJobs(f), await oneApi(f), parallel(f), untrusted(f), machinePrice(f), perCustomer(f), router(f),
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
  const table = ({ head, rows }: { head: string[]; rows: string[][] }) => [`| ${head.map(mdCell).join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.map(mdCell).join(' | ')} |`), ''];
  if (g.opening) out.push(`## ${g.opening.title}`, '', ...table(g.opening.table), g.opening.more, '', g.opening.note, '', `## ${g.opening.file}`, '');
  for (const step of g.run) out.push(`${step.title}: ${step.text}`, '', ...('command' in step ? ['```sh', step.command] : ['```ts', step.call]), '```', '');
  out.push(`\`${g.code.name}\`:`, '');
  out.push(`\`\`\`${g.code.lang}`, g.code.text, '```', '');
  out.push(g.code.note, '');
  const { text: lead, rows } = g.steps;
  out.push(lead, '');
  if (!rows.some(({ printed }) => printed)) out.push(...rows.map(({ title, result, text, line }) => `- ${title}: ${result}. ${text}${line ? ` Its line is \`\` ${line} \`\`.` : ''}`), '');
  else {
    const cell = (result: string, text: string, printed: string[] = []) => mdCell(`${result}. ${text} It printed \`${printed.join(' ')}\`.`);
    out.push('| What the code does | With the file as it stands | With one line taken out |', '|---|---|---|');
    for (const { title, result, text, line, printed, without } of rows) {
      out.push(`| ${title} | ${cell(result, text, printed)} | ${without ? `Without \`${mdCell(line!)}\`: ${cell(without.result, without.text, without.printed)}` : ''} |`);
    }
    out.push('');
  }
  if (g.code.python) out.push(g.code.python.setup, '', '```python', g.code.python.text, '```', '', g.code.python.note, '');
  if (g.boundary) {
    out.push(`## ${g.boundary.title}`, '', g.boundary.text, '');
    for (const { name, href, text } of g.boundary.ways) out.push(`- ${href ? `[${name}](${href})` : name}: ${text}`);
    out.push('', g.boundary.after, '');
  }
  for (const b of g.blocks) {
    if ('h2' in b) out.push(`## ${b.h2}`, '');
    else if ('p' in b) out.push(b.p, '');
    else if ('list' in b) out.push(...b.list.map((l) => `- ${l}`), '');
    else if ('table' in b) out.push(...table(b.table));
    else out.push('```ts', b.code, '```', '', 'It printed:', '', '```text', ...b.printed, '```', '');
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
    '@type': 'FAQPage',
    mainEntity: g.faq.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: inlineText(a) } })),
  };
}
