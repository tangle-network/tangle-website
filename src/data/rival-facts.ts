// What each rival publishes about itself, read from its own pricing page or docs on CHECKED. A cell is the rival's own
// figure with the page it came from; a figure the rival does not publish reads "Not published", never an estimate.
// Per-second prices are multiplied by 3,600 and nothing else. `wins` says plainly where the rival is the better pick.
// Tangle's column is never written here: compare-table.ts builds it from facts.ts.

import { E2B_CPU_SECOND, E2B_GIB_SECOND, E2B_PRICING } from './e2b-bill.mjs';

export const CHECKED = '2026-12-15';

export interface Cell { v: string; src?: string; hourly?: { amount: string; unit: string } }

// One quoted price supplies both the glanceable pair and the full sourced table.
function hourly(amount: string, unit: string, detail: string, src: string): Cell {
  return { v: amount + detail, src, hourly: { amount, unit } };
}

export const SANDBOX_ROWS = [
  ['cpu', 'Rate per vCPU-hour'],
  ['memory', 'Hourly memory rate'],
  ['plan', 'Plan fee'],
  ['credit', 'Free credit'],
  ['concurrency', 'Sandboxes at once'],
  ['session', 'Longest session'],
  ['isolation', 'Default isolation'],
  ['egress', 'Default egress'],
  ['cap', 'Spend cap, and what it does to running work'],
  ['regions', 'Regions'],
  ['byoc', 'Bring your own cloud'],
  ['bench', 'Published startup figure'],
] as const;
export type SandboxRow = (typeof SANDBOX_ROWS)[number][0];

export const ROUTER_ROWS = [
  ['price', 'Price of model tokens'],
  ['plan', 'Plan fee'],
  ['credit', 'Free credit'],
  ['cost', 'Cost of each request'],
  ['api', 'OpenAI-compatible'],
  ['cap', 'Spend cap, and what happens at it'],
  ['hosting', 'Hosting'],
  ['data', 'Data retention'],
] as const;
export type RouterRow = (typeof ROUTER_ROWS)[number][0];

export interface Rival<R extends string> { slug: string; name: string; cells: Record<R, Cell>; wins: string[] }

const NP = 'Not published';
export const DAYTONA_PRICING = 'https://www.daytona.com/pricing';
export const DAYTONA_CHECKED = '2026-12-18';
export const DAYTONA_TEAM_SESSION = '48 hours';
export const E2B_PRO_INCLUDED = 100;

export const SANDBOX_RIVALS: Rival<SandboxRow>[] = [
  {
    slug: 'e2b',
    name: 'E2B',
    cells: {
      cpu: hourly('$' + (E2B_CPU_SECOND * 3600).toFixed(4), 'Per vCPU, billed by the second', ` ($${E2B_CPU_SECOND} per vCPU-second)`, E2B_PRICING),
      memory: hourly('$' + (E2B_GIB_SECOND * 3600).toFixed(4), 'Per GiB of memory', ` per GiB-hour ($${E2B_GIB_SECOND} per GiB-second)`, E2B_PRICING),
      plan: { v: 'Hobby $0; Pro $150 a month; Enterprise from a $2,000 monthly commit', src: 'https://e2b.dev/pricing' },
      credit: { v: '$100 once, on Hobby', src: 'https://e2b.dev/pricing' },
      concurrency: { v: `Hobby 10. Pro includes ${E2B_PRO_INCLUDED}, up to 1,100 with add-ons.`, src: 'https://docs.e2b.dev/billing' },
      session: { v: 'Hobby 1 hour, Pro 24 hours of continuous running; pausing resets the clock', src: 'https://docs.e2b.dev/billing' },
      isolation: { v: 'Firecracker microVM for every sandbox', src: 'https://docs.e2b.dev/faq/security-and-compliance' },
      egress: { v: 'Open internet; can be turned off, or limited with allow and deny lists', src: 'https://docs.e2b.dev/network/internet-access' },
      cap: { v: 'Monthly spending limit per project; reaching it blocks the project. What happens to running sandboxes: not published', src: 'https://docs.e2b.dev/billing' },
      regions: { v: 'US, EU and APAC', src: 'https://e2b.dev/' },
      byoc: { v: 'Yes, on AWS, Google Cloud and Azure (Enterprise); the runtime is open source', src: 'https://docs.e2b.dev/byoc' },
      bench: { v: 'About 80 ms to load a sandbox from a saved template snapshot', src: 'https://docs.e2b.dev/template/how-it-works' },
    },
    wins: [
      'Every sandbox runs in a Firecracker microVM. Tangle defaults to Firecracker with a Docker fallback.',
      '$100 of credit to try it on the free plan; Tangle has no free credit.',
      'Bring your own cloud on AWS, Google Cloud and Azure, and an open-source runtime you can host.',
      'Three regions, including APAC.',
    ],
  },
  {
    slug: 'modal',
    name: 'Modal',
    cells: {
      cpu: hourly('$0.0710', 'Per vCPU equivalent, two per core', ' per vCPU-hour: $0.00003942 per physical core-second, and Modal counts one core as 2 vCPU', 'https://modal.com/pricing'),
      memory: hourly('$0.0240', 'Per GiB of memory', ' per GiB-hour ($0.00000667 per GiB-second)', 'https://modal.com/pricing'),
      plan: { v: 'Starter $0; Team $250 a month; Enterprise custom', src: 'https://modal.com/pricing' },
      credit: { v: '$30 a month on Starter, $100 a month on Team', src: 'https://modal.com/pricing' },
      concurrency: { v: 'Starter 250, Team 10,000, Enterprise 100,000', src: 'https://modal.com/products/sandboxes' },
      session: { v: '5 minutes by default, up to 24 hours', src: 'https://modal.com/docs/guide/sandboxes' },
      isolation: { v: 'gVisor or a microVM; which one is the default: not published', src: 'https://modal.com/products/sandboxes' },
      egress: { v: 'Any public IP address; block_network or outbound policies restrict it', src: 'https://modal.com/docs/guide/sandbox-networking' },
      cap: { v: 'Workspace spend limit; at it, Modal stops workloads that would add charges', src: 'https://modal.com/docs/guide/budgets' },
      regions: { v: 'us, eu and ap, plus narrower regions; choosing one costs 1.15 to 1.75 times more', src: 'https://modal.com/docs/guide/region-selection' },
      byoc: { v: NP, src: 'https://modal.com/pricing' },
      bench: { v: 'Starts in under one second', src: 'https://modal.com/products/sandboxes' },
    },
    wins: [
      'GPUs inside sandboxes.',
      '$30 of credit every month and 250 sandboxes at once on the free plan.',
      'More regions to choose from.',
    ],
  },
  {
    slug: 'daytona',
    name: 'Daytona',
    cells: {
      // Only the older schedule has a single per-vCPU rate. Keep its units explicit in both views.
      cpu: hourly('$0.0504', 'Per vCPU on the older daytona.io schedule', ' per vCPU on the older daytona.io schedule', 'https://www.daytona.io/pricing'),
      memory: hourly('$0.0162', 'Per GiB on the older daytona.io schedule', ' per GiB-hour on the older daytona.io schedule', 'https://www.daytona.io/pricing'),
      plan: { v: 'Daytona v2 charges for compute plus $0 a month on Starter or $250 on Team. Enterprise pricing is custom.', src: DAYTONA_PRICING },
      credit: { v: 'Starter gives personal organizations $100 for adding a card and $100 for verifying email.', src: DAYTONA_PRICING },
      concurrency: { v: '100 on Starter, 5,000 on Team, custom on Enterprise', src: DAYTONA_PRICING },
      session: { v: `24 hours on Starter, ${DAYTONA_TEAM_SESSION} on Team, custom on Enterprise`, src: DAYTONA_PRICING },
      isolation: { v: 'A virtual machine with its own kernel', src: 'https://www.daytona.com/docs/sandboxes' },
      egress: { v: 'Each sandbox can restrict outbound access by domain or IP range.', src: 'https://www.daytona.com/docs/network-limits' },
      cap: { v: 'Team and Enterprise offer project budgets.', src: DAYTONA_PRICING },
      regions: { v: 'US and Europe. Selecting a region changes the price.', src: 'https://www.daytona.com/docs/regions' },
      byoc: { v: 'Enterprise can run sandboxes on its own machines.', src: DAYTONA_PRICING },
      bench: { v: 'Under 90 ms for a Linux VM to start', src: 'https://www.daytona.com/' },
    },
    wins: [
      'Personal organizations can earn up to $200 in Starter compute credit.',
      'GPU sandboxes and Linux, Windows and macOS virtual machines.',
      'Enterprise teams can run sandboxes on their own machines.',
    ],
  },
  {
    slug: 'northflank',
    name: 'Northflank',
    cells: {
      cpu: hourly('$0.01667', 'Per vCPU on Northflank Cloud', ' on Northflank’s cloud', 'https://northflank.com/pricing'),
      memory: hourly('$0.00833', 'Per GB on Northflank Cloud', ' per GB-hour', 'https://northflank.com/pricing'),
      plan: { v: 'Free tier $0; pay as you go with no seat fees; Enterprise custom', src: 'https://northflank.com/pricing' },
      credit: { v: 'Up to $20 a month of resources on the free tier; a card is required', src: 'https://northflank.com/pricing' },
      concurrency: { v: 'No per-plan sandbox limit published; account quotas rise on request', src: 'https://northflank.com/docs/v1/application/billing/resource-plans-and-quotas' },
      session: { v: 'No cap: sandboxes run until you delete them', src: 'https://northflank.com/product/sandboxes' },
      isolation: { v: 'MicroVM (Cloud Hypervisor) for CPU sandboxes; gVisor for GPU sandboxes', src: 'https://northflank.com/product/sandboxes' },
      egress: { v: '“Private by default, with controlled ingress and egress”; rules by domain or IP range. Whether outbound is open by default: not published', src: 'https://northflank.com/product/sandboxes' },
      cap: { v: 'No hard cap published; billing thresholds raise invoices, and services are suspended when one cannot be paid', src: 'https://northflank.com/docs/v1/application/billing/billing-thresholds' },
      regions: { v: '17 managed regions in the Americas, Europe and Asia-Pacific', src: 'https://northflank.com/docs/v1/application/run/deploy-to-a-region' },
      byoc: { v: 'Yes: AWS, Google Cloud, Azure, Oracle and bare metal', src: 'https://northflank.com/product/sandboxes' },
      bench: { v: 'Cold start under 1 second', src: 'https://northflank.com/product/sandboxes' },
    },
    wins: [
      'A microVM for every CPU sandbox by default.',
      'Sandboxes in your own cloud account, and many more regions.',
      'Up to $20 a month of free resources.',
    ],
  },
  {
    slug: 'fly',
    name: 'Fly.io Sprites',
    cells: {
      cpu: hourly('$0.0385', 'Per CPU in active use', ' per CPU-hour, billed on CPU actually used', 'https://fly.io/sprites/'),
      memory: hourly('$0.021875', 'Per GB of memory', ' per GB-hour', 'https://fly.io/sprites/'),
      plan: { v: 'Free and pay as you go $0; Team $250 a month', src: 'https://fly.io/sprites/' },
      credit: { v: '$1 once, for a new account', src: 'https://fly.io/sprites/' },
      concurrency: { v: '3 Sprites on Free, 100 on pay as you go, 2,500 on Team', src: 'https://fly.io/sprites/' },
      session: { v: 'No cap published; a Sprite sleeps when idle unless you turn that off', src: 'https://docs.fly.io/sprites/sprites-2/overview' },
      isolation: { v: 'Firecracker microVM', src: 'https://fly.io/computers-compared/' },
      egress: { v: 'Open; an optional domain allowlist, held outside the VM', src: 'https://docs.fly.io/sprites/concepts/networking' },
      cap: { v: NP, src: 'https://fly.io/pricing/' },
      regions: { v: 'Sprites 2: Virginia (iad) only', src: 'https://docs.fly.io/sprites/sprites-2/overview' },
      byoc: { v: NP, src: 'https://fly.io/sprites/' },
      bench: { v: 'Checkpoint in about 300 ms; a cold start typically under 1 second', src: 'https://fly.io/sprites/checkpoint-restore/' },
    },
    wins: [
      'Long-lived machines that sleep when idle and checkpoint in about 300 ms.',
      'CPU billed only while it is used.',
    ],
  },
  {
    slug: 'vercel',
    name: 'Vercel Sandbox',
    cells: {
      cpu: hourly('$0.128', 'Per active CPU in iad1', ' per active-CPU hour in iad1; time waiting on I/O is not billed', 'https://vercel.com/docs/sandbox/pricing'),
      memory: hourly('$0.0212', 'Per GB of provisioned memory', ' per GB-hour of memory provisioned', 'https://vercel.com/docs/sandbox/pricing'),
      plan: { v: 'Hobby $0; Pro $20 a month; Enterprise custom', src: 'https://vercel.com/docs/plans/pro-plan' },
      credit: { v: 'Hobby: 5 CPU-hours and 420 GB-hours a month; Pro: $20 a month across Vercel', src: 'https://vercel.com/docs/sandbox/pricing' },
      concurrency: { v: 'Hobby 10, Pro 10,000, Enterprise 10,000', src: 'https://vercel.com/docs/sandbox/pricing' },
      session: { v: 'Hobby 45 minutes, Pro 24 hours per session; a persistent sandbox resumes after', src: 'https://vercel.com/docs/sandbox/pricing' },
      isolation: { v: 'Firecracker microVM', src: 'https://vercel.com/docs/sandbox/concepts/security' },
      egress: { v: 'Open; network policies restrict it', src: 'https://vercel.com/docs/sandbox/concepts/security' },
      cap: { v: 'Hobby: new sandboxes pause at the quota. Pro: budgets alert, call a webhook or pause production deployments. What happens to a running sandbox: not published', src: 'https://vercel.com/docs/spend-management' },
      regions: { v: '19 regions, iad1 by default', src: 'https://vercel.com/docs/sandbox/concepts/regions' },
      byoc: { v: NP, src: 'https://vercel.com/docs/sandbox' },
      bench: { v: 'No figure; the docs say sandboxes “start in milliseconds”', src: 'https://vercel.com/docs/sandbox' },
    },
    wins: [
      '19 regions.',
      '10,000 sandboxes at once on Pro, and idle CPU is not billed.',
    ],
  },
  {
    slug: 'cloudflare',
    name: 'Cloudflare Sandbox',
    cells: {
      cpu: hourly('$0.072', 'Per active vCPU above the plan allowance', ' per vCPU-hour of active CPU ($0.000020 per vCPU-second)', 'https://developers.cloudflare.com/containers/platform/pricing/'),
      memory: hourly('$0.009', 'Per GiB above the plan allowance', ' per GiB-hour provisioned ($0.0000025 per GiB-second)', 'https://developers.cloudflare.com/containers/platform/pricing/'),
      plan: { v: 'Workers Paid, $5 a month', src: 'https://developers.cloudflare.com/containers/platform/pricing/' },
      credit: { v: 'Each month on Workers Paid: 375 vCPU-minutes, 25 GiB-hours of memory, 200 GB-hours of disk', src: 'https://developers.cloudflare.com/containers/platform/pricing/' },
      concurrency: { v: 'Per account: 15,000 vCPU and 60 TiB of memory at once, raised on request', src: 'https://developers.cloudflare.com/containers/platform/limits/' },
      session: { v: 'No fixed maximum, and no guaranteed run time', src: 'https://developers.cloudflare.com/containers/faq/' },
      isolation: { v: 'MicroVM with its own kernel', src: 'https://developers.cloudflare.com/sandbox/' },
      egress: { v: 'Internet off (enableInternet: false); your Worker allows destinations', src: 'https://developers.cloudflare.com/sandbox/concepts/security/' },
      cap: { v: 'Hard spending limits cover Workers and Durable Objects; Containers are not listed', src: 'https://developers.cloudflare.com/billing/manage/spend-management/' },
      regions: { v: 'No region choice; Cloudflare picks the location', src: 'https://developers.cloudflare.com/containers/faq/' },
      byoc: { v: NP, src: 'https://developers.cloudflare.com/sandbox/' },
      bench: { v: 'Cold starts often 1 to 3 seconds', src: 'https://developers.cloudflare.com/containers/faq/' },
    },
    wins: [
      'Internet off by default, with a microVM per sandbox.',
      'Idle CPU is not billed.',
      'Runs beside your Workers on Cloudflare’s network.',
    ],
  },
];

export const ROUTER_RIVALS: Rival<RouterRow>[] = [
  {
    slug: 'openrouter',
    name: 'OpenRouter',
    cells: {
      price: { v: 'Provider list price; 5.5% is added when you buy credits (8% on Business)', src: 'https://openrouter.ai/pricing' },
      plan: { v: 'No subscription on Free, Standard and Business; Enterprise by contract', src: 'https://openrouter.ai/pricing' },
      credit: { v: 'A small allowance for new users, and free models', src: 'https://openrouter.ai/docs/faq' },
      cost: { v: 'usage.cost in every response', src: 'https://openrouter.ai/docs/cookbook/administration/usage-accounting' },
      api: { v: 'Yes', src: 'https://openrouter.ai/docs/faq' },
      cap: { v: 'Credit limit per key, reset daily, weekly or monthly; requests fail with 403 at the limit', src: 'https://openrouter.ai/docs/guides/best-practices/capping-shared-agent-keys' },
      hosting: { v: 'Managed only', src: 'https://openrouter.ai/docs/quickstart' },
      data: { v: 'Zero-retention routing on every plan; EU in-region routing on Business and Enterprise', src: 'https://openrouter.ai/docs/guides/features/zdr' },
    },
    wins: [
      'A larger catalog, including free models.',
      'Zero-retention routing on every plan and an EU endpoint.',
      'No platform rate limit on paid models.',
    ],
  },
  {
    slug: 'litellm',
    name: 'LiteLLM',
    cells: {
      price: { v: 'You pay providers directly, with your own keys', src: 'https://docs.litellm.ai/docs/proxy/virtual_keys' },
      plan: { v: 'Open source $0; Enterprise priced by deployment size', src: 'https://docs.litellm.ai/docs/enterprise' },
      credit: { v: 'Not applicable: the open-source gateway is free', src: 'https://www.litellm.ai/' },
      cost: { v: 'x-litellm-response-cost response header; response_cost in the Python SDK', src: 'https://docs.litellm.ai/docs/proxy/cost_tracking' },
      api: { v: 'Yes', src: 'https://github.com/BerriAI/litellm' },
      cap: { v: 'max_budget per key, user, team and more, with reset periods; requests past it are refused', src: 'https://docs.litellm.ai/docs/proxy/error_reference' },
      hosting: { v: 'You host it (Docker, Helm); a managed service: not published', src: 'https://docs.litellm.ai/docs/enterprise' },
      data: { v: 'Stays in your own setup when you host it', src: 'https://docs.litellm.ai/docs/data_security' },
    },
    wins: [
      'Free, open source, and runs inside your own network with your own provider keys.',
      'Budgets at more levels: key, user, team, organization, tag and model.',
    ],
  },
];
