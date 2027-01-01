// /compare/ai-agent-sandbox-providers/: which sandbox fits which job. Every cell links to the page it was read on, and the
// HTML page and its Markdown copy print the same strings. A provider's amounts for the sample hour are worked out here from
// its rates, so a changed rate is one edit. Tangle's figures come from facts.ts, which reads its live price list.
import { PRICE_LIST, tangleFacts, type TangleFacts } from './facts';
import { mdCell } from './inline';
import { hourLabel, hourlyPrice } from './sandbox-hour.mjs';
import { startNowMarkdown } from './start-now.mjs';

export const CHECKED = '1 January 2027';
export const PATH = '/compare/ai-agent-sandbox-providers/';
export const MD_PATH = '/compare/ai-agent-sandbox-providers.md';
export const TITLE = 'Which sandbox for my AI agent? 15 providers compared';
export const DESCRIPTION = 'Prices, start times, run limits, pausing, isolation, regions and graphics cards at 15 agent sandbox providers, each linked to its source.';
export const H1 = 'Which sandbox for my agent?';
export const ANSWER = 'No single sandbox wins. Upstash Box is the cheapest to keep on. E2B keeps running programs through a pause, and its code is open. Modal ran a measured build fastest of the 13 here, and rents graphics cards. Vercel runs in 19 regions. Choose Tangle when one dollar cap has to cover your coding agent’s machine and its model calls.';

const HOUR = 3600;
const usd = (amount: number) => hourLabel(amount);
const link = (text: string, href: string) => `[${text}](${href})`;

// The sample hour: 2 vCPU, 4 GiB of memory and 10 GB of disk. "Busy" keeps both processors working for 60 minutes. "Waiting"
// has them busy for 5 minutes and idle for 55 while a model answers, with the memory in use all hour.
const cpu = 2, gib = 4, disk = 10, active = 5 / 60;
const activeCpu = cpu * active;

interface Provider {
  id: string; name: string; cpu: string; memory: string; billed: string;
  busy: number; waiting: number; how: string; src: string;
}

const providers = (f: TangleFacts): Provider[] => {
  const tangle = hourlyPrice(f.rate, cpu, gib, disk);
  const sprites = gib * 0.021875 + disk * 0.000683;
  const cloudflare = HOUR * (gib * 0.0000025 + disk * 0.00000007);
  const modal = { core: HOUR * 0.00003942, gib: HOUR * 0.00000667 };
  return [
    { id: 'upstash', name: 'Upstash Box', cpu: '$0.10 while busy', memory: 'Free', billed: 'Processor time used, or a fixed hourly price for a box kept on', busy: 0.0111, waiting: 0.0111, how: `A small box kept on. Billed by use, before disk, the busy hour is ${usd(cpu * 0.1)} and the waiting hour ${usd(activeCpu * 0.1)}.`, src: 'https://upstash.com/pricing/box' },
    { id: 'boat', name: 'boat.dev', cpu: '$0.018 for 2 vCPU and 4 GB', memory: 'Included', billed: 'Time running', busy: 0.018, waiting: 0.018, how: 'Its small machine, with 51 GB of disk. Plans start at $20 a month.', src: 'https://docs.boat.dev/pricing.md' },
    { id: 'beam', name: 'Beam', cpu: '$0.011 shared, $0.05 Performance', memory: '$0.0055 shared, $0.01 Performance', billed: 'Time running', busy: cpu * 0.011 + gib * 0.0055, waiting: cpu * 0.011 + gib * 0.0055, how: `Shared processors. On Performance, the tier new accounts start on, it is ${usd(cpu * 0.05 + gib * 0.01)}.`, src: 'https://www.beam.cloud/pricing' },
    { id: 'tangle', name: 'Tangle', cpu: `${f.cpu} shared, $${f.rate.dedicatedCpuCoreHourUsd} dedicated`, memory: f.memory, billed: `Time running, ${f.minimum} an hour at least`, busy: tangle, waiting: tangle, how: `Shared processors. With dedicated ones it is ${usd(hourlyPrice(f.rate, cpu, gib, disk, true))}.`, src: PRICE_LIST },
    { id: 'northflank', name: 'Northflank', cpu: '$0.01667', memory: '$0.00833', billed: 'Time running', busy: 0.06667, waiting: 0.06667, how: 'Its nf-compute-200 size. Temporary disk is free.', src: 'https://northflank.com/pricing' },
    { id: 'freestyle', name: 'Freestyle', cpu: '$0.04032', memory: '$0.0129', billed: 'Time running', busy: cpu * 0.04032 + gib * 0.0129 + disk * 0.000086, waiting: cpu * 0.04032 + gib * 0.0129 + disk * 0.000086, how: 'After the 200 vCPU-hours and 400 GiB-hours each month includes.', src: 'https://www.freestyle.sh/pricing' },
    { id: 'e2b', name: 'E2B', cpu: usd(HOUR * 0.000014), memory: usd(HOUR * 0.0000045), billed: 'Time running', busy: HOUR * (cpu * 0.000014 + gib * 0.0000045), waiting: HOUR * (cpu * 0.000014 + gib * 0.0000045), how: 'The first 10 GB of disk are free.', src: 'https://e2b.dev/pricing' },
    { id: 'blaxel', name: 'Blaxel', cpu: 'Included with memory', memory: usd(HOUR * 0.0000115), billed: 'Memory while awake', busy: HOUR * gib * 0.0000115, waiting: HOUR * gib * 0.0000115, how: '4 GB brings 2 processors. Asleep, it bills only the stored snapshot.', src: 'https://blaxel.ai/pricing' },
    { id: 'daytona', name: 'Daytona', cpu: '$0.101 for a core of 2 vCPU', memory: '$0.0162', billed: 'Time running', busy: (cpu / 2) * 0.101 + gib * 0.0162, waiting: (cpu / 2) * 0.101 + gib * 0.0162, how: 'On demand, on AMD Zen 3. A machine it may interrupt costs 30% less.', src: 'https://www.daytona.com/pricing' },
    { id: 'sprites', name: 'Fly.io Sprites', cpu: '$0.0385 while busy', memory: '$0.021875', billed: 'Processor time and memory used', busy: cpu * 0.0385 + sprites, waiting: activeCpu * 0.0385 + sprites, how: 'With all 4 GiB in use. Asleep, it bills only stored data.', src: 'https://docs.fly.io/sprites/sprites-2/overview' },
    { id: 'namespace', name: 'Namespace', cpu: '$0.09 with 2 GB of memory', memory: 'Included', billed: 'Time running, by the minute', busy: 60 * 0.003, waiting: 60 * 0.003, how: `An Instance, which has no pause. Inside a monthly plan it is ${usd(60 * 0.002)}. A Devbox, which keeps its files, starts at ${usd(60 * 0.004)}.`, src: 'https://namespace.so/pricing' },
    { id: 'cloudflare', name: 'Cloudflare', cpu: '$0.072 while busy', memory: '$0.009', billed: 'Processor time used, memory and disk while running', busy: HOUR * cpu * 0.00002 + cloudflare, waiting: HOUR * activeCpu * 0.00002 + cloudflare, how: 'A custom size, past the monthly allowance. Needs the $5 Workers plan.', src: 'https://developers.cloudflare.com/containers/platform/pricing/' },
    { id: 'tensorlake', name: 'Tensorlake', cpu: '$0.07 while busy', memory: '$0.015', billed: 'Processor time used, and a fifth of it when idle', busy: cpu * 0.07 + gib * 0.015 + disk * 0.0002, waiting: (activeCpu + cpu * 0.2 * (1 - active)) * 0.07 + gib * 0.015 + disk * 0.0002, how: `On credits. On the $250 plan the busy hour is ${usd(cpu * 0.042 + gib * 0.009 + disk * 0.0001)}.`, src: 'https://www.tensorlake.ai/pricing' },
    { id: 'modal', name: 'Modal', cpu: `${usd(modal.core)} for a core of 2 vCPU`, memory: usd(modal.gib), billed: 'What you reserve or use, whichever is higher', busy: (cpu / 2) * modal.core + gib * modal.gib, waiting: ((activeCpu / 2) + 0.125 * (1 - active)) * modal.core + gib * modal.gib, how: 'With no processors reserved, an idle sandbox bills an eighth of a core.', src: 'https://modal.com/pricing' },
    { id: 'vercel', name: 'Vercel Sandbox', cpu: '$0.128 while busy', memory: '$0.0212', billed: 'Processor time used, memory while running', busy: cpu * 0.128 + gib * 0.0212, waiting: activeCpu * 0.128 + gib * 0.0212, how: 'In its Washington region. Others cost more or less.', src: 'https://vercel.com/docs/sandbox/pricing' },
  ].sort((a, b) => a.busy - b.busy);
};

// https://www.computesdk.com/benchmarks/sandboxes, the boards dated 25 December 2026. How each is scored:
// https://www.computesdk.com/methodology. Northflank is on neither, and Tensorlake has no build time.
const BOARD = 'https://www.computesdk.com/benchmarks/sandboxes';
const measured: Record<string, { burst?: number; build?: number }> = {
  upstash: { burst: 75.8, build: 54.45 }, boat: { burst: 24.1, build: 133.88 }, beam: { burst: 88.5, build: 76.04 },
  tangle: { burst: 74.2, build: 48.25 }, northflank: {}, freestyle: { burst: 83.8, build: 112.95 }, e2b: { burst: 80.7, build: 89.09 },
  blaxel: { burst: 96.6, build: 56.51 }, daytona: { burst: 84.9, build: 45.91 }, sprites: { burst: 51.8, build: 101.11 },
  namespace: { burst: 19.5, build: 43.25 }, cloudflare: { burst: 92.8, build: 71.57 }, tensorlake: { burst: 75.3 },
  modal: { burst: 92.7, build: 41.8 }, vercel: { burst: 95.4, build: 99.02 },
};

const NOT_STATED = 'Not stated';
type Cells = { start: string; run: string; pause: string; isolation: string; network: string; regions: string; gpu: string; own: string; code: string; pick: string };

const details = (f: TangleFacts): Record<string, Cells> => ({
  upstash: {
    start: NOT_STATED,
    run: link('No limit for a box kept on. Others pause after 6 idle hours, or 1 on Free', 'https://upstash.com/docs/box/overall/how-it-works'),
    pause: link('Files. Running programs stop', 'https://upstash.com/box'),
    isolation: link('A container each', 'https://upstash.com/docs/box/overall/security'),
    network: link('All, none, or a list of domains and addresses', 'https://upstash.com/docs/box/overall/network-policy'),
    regions: link('1: AWS us-east-1', 'https://upstash.com/box'),
    gpu: NOT_STATED, own: NOT_STATED, code: NOT_STATED,
    pick: 'Choose Upstash Box when one small machine has to stay on at the lowest price here, or your agent mostly waits. Each box is a container, and all of them run in one region.',
  },
  boat: {
    start: NOT_STATED,
    run: link('30 days at most before it stops itself, or never if you turn that off', 'https://docs.boat.dev/limits'),
    pause: link('The disk, for at least 14 days. Programs restart', 'https://docs.boat.dev/concepts'),
    isolation: link('A virtual machine each', 'https://docs.boat.dev/security/isolation'),
    network: link('Open, closed, or a list of domains and addresses', 'https://docs.boat.dev/api/reference/sandboxes/set-network-policy'),
    regions: link('Europe and Japan', 'https://docs.boat.dev/compliance'),
    gpu: link('No', 'https://docs.boat.dev/machines'), own: NOT_STATED, code: NOT_STATED,
    pick: 'Choose boat.dev when you want a whole virtual machine for cents and can pay $20 a month up front. It was the slowest of the 13 providers here in the measured build.',
  },
  beam: {
    start: link('Half a second', 'https://www.beam.cloud/'),
    run: `${link('No limit', 'https://docs.beam.cloud/v2/sandbox/configuration')} with \`keep_warm_seconds=-1\``,
    pause: link('Its virtual machines keep memory and disk. Sandboxes save snapshots', 'https://docs.beam.cloud/v2/vm/lifecycle'),
    isolation: `${link('A container each', 'https://docs.beam.cloud/v2/vm/overview')}, or a microVM with \`use_vm=True\``,
    network: link('All, none, or a list of hosts and addresses', 'https://docs.beam.cloud/v2/sandbox/networking'),
    regions: link('United States unless you choose another', 'https://docs.beam.cloud/v2/security/security'),
    gpu: `RTX 4090 ${link('$0.69', 'https://www.beam.cloud/pricing')}, H100 $3.50 an hour`,
    own: `Yes, at ${link('$0.019', 'https://www.beam.cloud/pricing')} per vCPU-hour and $0.009 per GB-hour in your cloud, or on [your own hardware](https://docs.beam.cloud/v2/scaling/pools)`, code: NOT_STATED,
    pick: 'Choose Beam when cheap shared processors and graphics cards should come from one account.',
  },
  tangle: {
    start: link(f.bench.create.replace(/^a m/, 'M'), 'https://tangle.tools/benchmarks/'),
    run: `${link(f.plans.payGo.run ? `1 hour unless you raise it, ${f.plans.payGo.run} at most` : '1 hour unless you raise it, then no limit but your dollar cap', 'https://docs.tangle.tools/sandbox/limits')}. Idle and with no timer set, it ${link('stops within 30 minutes', 'https://docs.tangle.tools/sandbox/lifecycle#timers-that-stop-or-delete-a-sandbox')}`,
    pause: `${link('Files in the home folder', 'https://docs.tangle.tools/sandbox/lifecycle')}, for ${link('at least 30 days with credit, 7 once it runs out', 'https://docs.tangle.tools/sandbox/cost#stopped-sandboxes-and-snapshots')}. Running programs stop`,
    isolation: link('Firecracker microVMs and Docker containers. Name the Firecracker runtime and you get it or an error.', 'https://docs.tangle.tools/sandbox/lifecycle'),
    network: link('Open, a list of hosts, or blocked', 'https://docs.tangle.tools/sandbox/egress'),
    regions: link('Europe and the United States', 'https://tangle.tools/benchmarks/'),
    gpu: link('No new leases are open', 'https://docs.tangle.tools/sandbox/gpu-leases'),
    own: link('On request', 'https://tangle.tools/llms.txt'), code: 'Not open source',
    pick: `Choose Tangle when Claude Code, Codex or OpenCode should come installed and one dollar cap must hold for the machine and its model calls. Look elsewhere for graphics cards, for programs that survive a stop, or for more than ${Math.max(...f.limits.map((plan) => plan.memoryGB))} GiB of memory.`,
  },
  northflank: {
    start: link('0.8 seconds', 'https://northflank.com/product/sandboxes'),
    run: link('No limit. It runs until you delete it', 'https://northflank.com/product/sandboxes'),
    pause: link('Files on an attached volume. Running programs stop', 'https://northflank.com/docs/v1/application/sandboxes/configure-and-manage-sandboxes'),
    isolation: link('A microVM each, or gVisor with a graphics card', 'https://northflank.com/docs/v1/application/sandboxes/sandboxes-on-northflank-cloud'),
    network: link('Allowed domains', 'https://northflank.com/product/sandboxes'),
    regions: link('17', 'https://northflank.com/docs/v1/application/run/deploy-to-a-region'),
    gpu: `L4 ${link('$0.80', 'https://northflank.com/pricing')}, H100 $2.74 an hour`,
    own: `Yes, at ${link('$0.02083', 'https://northflank.com/pricing')} per node vCPU-hour`, code: NOT_STATED,
    pick: 'Choose Northflank when sandboxes should sit beside your services and databases, or run in your own cloud account at a published price.',
  },
  freestyle: {
    start: link('65 ms', 'https://www.freestyle.sh/'),
    run: link('Days or weeks, by its own account', 'https://www.freestyle.sh/'),
    pause: link('Memory, running programs and files', 'https://www.freestyle.sh/docs/vms/lifecycle'),
    isolation: link('A virtual machine each', 'https://www.freestyle.sh/docs/vms'),
    network: link('Closed until your firewall rules allow it', 'https://www.freestyle.sh/docs/vms/network/firewall'),
    regions: NOT_STATED,
    gpu: link('Beta, on request', 'https://www.freestyle.sh/docs/guides/run-gpu-workloads-in-a-sandbox'),
    own: link('No, but it rents you dedicated servers', 'https://www.freestyle.sh/metal'), code: NOT_STATED,
    pick: 'Choose Freestyle when a machine should freeze with its programs in memory and grow while it runs, and several machines need a private network.',
  },
  e2b: {
    start: NOT_STATED,
    run: link('1 hour on Hobby, 24 hours on Pro, longer on Enterprise. A pause starts the count again', 'https://docs.e2b.dev/faq/sandbox-lifetime'),
    pause: link('Memory, running programs and files, until you delete it', 'https://docs.e2b.dev/sandbox/persistence'),
    isolation: link('A Firecracker microVM each', 'https://github.com/e2b-dev/runtime'),
    network: link('On, off, or lists of domains and addresses', 'https://docs.e2b.dev/network/internet-access'),
    regions: `${link('Several', 'https://docs.e2b.dev/faq/migrate-between-regions')}, with ${link('Europe on request', 'https://docs.e2b.dev/faq/eu-region')}`,
    gpu: link('No', 'https://docs.e2b.dev/faq/gpu-support'),
    own: link('Yes, yourself or in your cloud on Enterprise', 'https://docs.e2b.dev/byoc'),
    code: link('Apache-2.0', 'https://github.com/e2b-dev/runtime'),
    pick: 'Choose E2B when a pause must keep running programs, or you want a sandbox service whose code you can read and host. It beats Tangle on both.',
  },
  blaxel: {
    start: link('Wakes in under 25 ms', 'https://docs.blaxel.ai/Sandboxes/Overview'),
    run: link('No limit on higher tiers. Deleted after 7 days on tier 0, 30 on tier 1', 'https://docs.blaxel.ai/Sandboxes/Expiration'),
    pause: link('Memory, running programs and files', 'https://docs.blaxel.ai/Sandboxes/Overview'),
    isolation: link('A virtual machine each', 'https://docs.blaxel.ai/Sandboxes/Overview'),
    network: link('Lists of allowed and forbidden domains', 'https://docs.blaxel.ai/Sandboxes/Dedicated-proxy-network'),
    regions: link('4: Oregon, Virginia, London, Frankfurt', 'https://docs.blaxel.ai/Infrastructure/Regions'),
    gpu: NOT_STATED,
    own: `On your servers, on request. Its cloud is ${link(usd(HOUR * 0.0000115), 'https://blaxel.ai/pricing')} per GB-hour`, code: NOT_STATED,
    pick: 'Choose Blaxel when agents sleep for most of the day and must wake at once with their memory. It also scored highest here when 100 sandboxes start together.',
  },
  // Daytona v2 only. Its older docs, under daytona.io/docs/en, describe v0: containers by default, and no pause for them.
  daytona: {
    start: link('Under 90 ms', 'https://www.daytona.com/'),
    run: link('24 hours on Starter, 48 on Team', 'https://www.daytona.com/docs/limits'),
    pause: link('Memory, running programs and files, if you create it as persistent', 'https://www.daytona.com/docs/persistence'),
    isolation: link('A virtual machine each', 'https://www.daytona.com/docs/isolation'),
    network: link('Open, none, or lists of domains and addresses', 'https://www.daytona.com/docs/network-limits'),
    regions: link('12 places in the United States and Europe', 'https://www.daytona.com/docs/regions'),
    gpu: `RTX 4090 ${link('$0.57', 'https://www.daytona.com/pricing')}, H100 $2.47 an hour, when it may interrupt them`,
    own: link('Yes, on Enterprise', 'https://www.daytona.com/docs/bring-your-own-compute'),
    code: link('AGPL-3.0 for the old version, with no updates since June 2026', 'https://github.com/daytonaio/daytona'),
    pick: 'Choose Daytona when your agent needs macOS or Windows, one machine with 64 cores, or a pause that keeps its memory.',
  },
  sprites: {
    start: NOT_STATED,
    run: link('No limit once you turn off sleep', 'https://docs.fly.io/sprites/keeping-sprites-running'),
    pause: link('Memory, running programs and files, with 16 GB of memory or less', 'https://docs.fly.io/sprites/concepts/lifecycle'),
    isolation: link('A microVM each', 'https://docs.fly.io/sprites/'),
    network: link('None, or rules by domain', 'https://docs.fly.io/sprites/sprites-2/egress-policies'),
    regions: link('1: Virginia', 'https://docs.fly.io/sprites/sprites-2/overview'),
    gpu: NOT_STATED, own: NOT_STATED, code: NOT_STATED,
    pick: 'Choose Sprites when an agent needs a computer that falls asleep by itself and wakes when a request arrives. It runs only in Virginia.',
  },
  namespace: {
    start: NOT_STATED,
    run: link('A Devbox: 3 hours on Developer, 24 hours on Business', 'https://namespace.so/docs/devbox/lifecycle'),
    pause: link('A Devbox keeps files, and running programs stop. An Instance is deleted at its deadline', 'https://namespace.so/docs/devbox/persistence'),
    isolation: link('A virtual machine each', 'https://namespace.so/docs/platform/instances/'),
    network: link('A list of allowed domains', 'https://namespace.so/docs/platform/instances/egress-policy'),
    regions: link('You choose a continent or a datacenter', 'https://namespace.so/docs/platform/instances/machines'), gpu: NOT_STATED, own: NOT_STATED, code: NOT_STATED,
    pick: 'Choose Namespace when your agent builds for macOS or Windows, or your GitHub builds already run there.',
  },
  cloudflare: {
    start: link('1 to 3 seconds', 'https://developers.cloudflare.com/containers/faq/'),
    run: link('Stops 6 hours after the last request at the latest, unless your code keeps it awake', 'https://developers.cloudflare.com/sandbox/concepts/lifetime/'),
    pause: link('Files, if you save a snapshot (beta). Running programs stop', 'https://developers.cloudflare.com/containers/guides/snapshots/'),
    isolation: link('A microVM each', 'https://developers.cloudflare.com/sandbox/'),
    network: link('On, or only the hosts your Worker lets through', 'https://developers.cloudflare.com/containers/configuration/outbound-traffic/'),
    regions: link('Cloudflare picks the place. You can require a jurisdiction', 'https://developers.cloudflare.com/containers/concepts/placement/'),
    gpu: NOT_STATED, own: NOT_STATED, code: NOT_STATED,
    pick: 'Choose Cloudflare when your product already runs on Workers and a Worker should decide what the code can reach.',
  },
  tensorlake: {
    start: link('Hundreds of milliseconds', 'https://docs.tensorlake.ai/sandboxes/introduction'),
    run: link('2 hours free, 24 hours on credits, no limit on Pro', 'https://docs.tensorlake.ai/faqs/pricing-limits-faq'),
    pause: link('Memory, running programs and files, if you named it', 'https://docs.tensorlake.ai/sandboxes/lifecycle'),
    isolation: link('A microVM each', 'https://docs.tensorlake.ai/sandboxes/introduction'),
    network: link('Lists of domains and addresses, in and out', 'https://docs.tensorlake.ai/sandboxes/firewalls'),
    regions: NOT_STATED,
    gpu: `Reserved H100 ${link('$3.95', 'https://www.tensorlake.ai/pricing')} an hour`,
    own: link('Yes, in your AWS account once enabled', 'https://docs.tensorlake.ai/platform/self-hosted-compute/aws'), code: NOT_STATED,
    pick: 'Choose Tensorlake when a pause must keep memory and the machines have to sit in your own AWS account.',
  },
  modal: {
    start: link('Under a second', 'https://modal.com/products/sandboxes'),
    run: link('24 hours', 'https://modal.com/docs/guide/sandboxes'),
    pause: link('Files, for 30 days unless you change it. Memory snapshots are an alpha and last 7', 'https://modal.com/docs/guide/sandbox-snapshots'),
    isolation: link('gVisor containers, or microVMs', 'https://modal.com/docs/guide/sandboxes'),
    network: link('None, or lists of domains and addresses', 'https://modal.com/docs/guide/sandbox-networking'),
    regions: link('You choose, for 1.15 to 1.75 times the price', 'https://modal.com/docs/guide/region-selection'),
    gpu: `H100 ${link('$4.29', 'https://modal.com/pricing')} an hour. T4 to B200`, own: NOT_STATED, code: NOT_STATED,
    pick: 'Choose Modal when the work needs a graphics card or a heavy build: it was the fastest of the 13 providers here in the measured build.',
  },
  vercel: {
    start: link('Under 300 ms', 'https://vercel.com/sandbox'),
    run: link('45 minutes on Hobby, 24 hours on Pro', 'https://vercel.com/sandbox'),
    pause: link('Files. Running programs stop', 'https://vercel.com/docs/sandbox/concepts/persistent-sandboxes'),
    isolation: link('A Firecracker microVM each', 'https://vercel.com/docs/sandbox/concepts/security'),
    network: link('A firewall you can set for each sandbox', 'https://vercel.com/docs/sandbox/concepts/firewall'),
    regions: link('19', 'https://vercel.com/docs/sandbox/concepts/regions'),
    gpu: NOT_STATED, own: NOT_STATED, code: NOT_STATED,
    pick: 'Choose Vercel Sandbox when the sandbox has to run near your users, or your product is on Vercel. Waiting for a model costs only memory.',
  },
});

/** Which to open first for a job, and the fact that decides it. */
const jobs = (f: TangleFacts): [string, string, string][] => [
  ['A small machine that stays on all month', 'Upstash Box, then boat.dev', '2 vCPU and 4 GB cost [$8 a month](https://upstash.com/pricing/box) kept on at Upstash.'],
  ['Claude Code or Codex in the cloud under one dollar cap', 'Tangle', `The agents come installed. [One cap](https://docs.tangle.tools/sandbox/cost) covers the machine and its Tangle Router calls.`],
  ['An agent that goes quiet and must carry on where it was', 'E2B, Blaxel, Daytona, Freestyle', 'A pause [keeps memory and running programs](https://docs.e2b.dev/sandbox/persistence). On Tangle, Vercel and Upstash only files stay.'],
  ['Code from strangers', 'E2B, Vercel', 'Both document [a Firecracker microVM for each sandbox](https://vercel.com/docs/sandbox/concepts/security).'],
  ['A graphics card', 'Daytona, Northflank, Beam, Modal', 'All four rent an H100 by the hour, from $2.47 at Daytona, which may interrupt it, to $4.29 at Modal. [Tangle has no new leases open](https://docs.tangle.tools/sandbox/gpu-leases).'],
  ['A long build or test run', 'Modal, Namespace, Daytona, Tangle', 'They took [42, 43, 46 and 48 seconds](https://www.computesdk.com/benchmarks/sandboxes) for the same install and typecheck.'],
  ['100 sandboxes at the same moment', 'Blaxel, Vercel', 'They score [96.6 and 95.4 of 100](https://www.computesdk.com/benchmarks/sandboxes). Tangle scores 74.2.'],
  ['Your own cloud or your own servers', 'E2B, Northflank, Beam', 'E2B’s [code is Apache-2.0](https://github.com/e2b-dev/runtime). Northflank and Beam publish a price for running in your account.'],
  ['A session longer than 24 hours', 'boat.dev, Sprites, Upstash Box, Beam', `All four can stay on without an end, as can the higher tiers of Blaxel and Tensorlake. A Tangle agent run ends after 1 hour unless you [raise it](https://docs.tangle.tools/sandbox/limits).`],
  ['Close to users on several continents', 'Vercel, Northflank', 'They run in [19](https://vercel.com/docs/sandbox/concepts/regions) and [17](https://northflank.com/docs/v1/application/run/deploy-to-a-region) regions.'],
  ['macOS or Windows', 'Daytona, Namespace', 'Both sell [virtual machines with either system](https://namespace.so/docs/platform/instances/).'],
];

export interface Table { id: string; title: string; text?: string; head: string[]; rows: string[][] }

export async function whichSandbox() {
  const f = await tangleFacts();
  const list = providers(f), facts = details(f);
  const row = (...keys: (keyof Cells)[]) => list.map(({ id, name }) => [name, ...keys.map((key) => facts[id][key])]);
  const tables: Table[] = [
    { id: 'jobs', title: 'Which one for which job', head: ['The job', 'Open first', 'Why'], rows: jobs(f) },
    {
      id: 'hour', title: 'The same hour at every provider',
      text: 'The machine has 2 vCPU, 4 GiB of memory and 10 GB of disk. In the busy hour both processors work for 60 minutes. In the waiting hour they work for 5 and sit idle for 55 while a model answers.',
      head: ['Provider', 'Busy hour', 'Waiting hour', 'What it covers'],
      rows: list.map((p) => [p.name, link(usd(p.busy), p.src), usd(p.waiting), p.how]),
    },
    {
      id: 'rates', title: 'Rates',
      text: 'US dollars an hour, before plan fees and free allowances.',
      head: ['Provider', 'One vCPU', 'One GB of memory', 'You pay for'],
      rows: list.map((p) => [p.name, link(p.cpu, p.src), p.memory, p.billed]),
    },
    {
      id: 'speed', title: 'Start time and a real build',
      text: `The provider’s own figure is its claim. The other two columns were measured by [ComputeSDK](https://www.computesdk.com/methodology) on 25 December 2026. One scores 100 sandboxes started together, out of 100. The other times one job: install the tools, clone a repository, install its packages and typecheck it. ComputeSDK does not say which machine size each provider got.`,
      head: ['Provider', 'Own figure for a start', '100 at once, score', 'The build, seconds'],
      rows: list.map(({ id, name }) => {
        const { burst, build } = measured[id];
        return [name, facts[id].start, burst === undefined ? 'Not measured' : link(burst.toFixed(1), BOARD), build === undefined ? 'Not measured' : link(build.toFixed(1), BOARD)];
      }),
    },
    { id: 'pause', title: 'How long it runs and what a pause keeps', head: ['Provider', 'Longest run', 'What a pause keeps'], rows: row('run', 'pause') },
    { id: 'isolation', title: 'Isolation, network and regions', head: ['Provider', 'Isolation', 'Outgoing network', 'Regions'], rows: row('isolation', 'network', 'regions') },
    { id: 'own', title: 'Graphics cards, your own servers and the licence', head: ['Provider', 'Graphics cards', 'On your servers', 'Licence of the server code'], rows: row('gpu', 'own', 'code') },
  ];
  const own = ['upstash', 'boat', 'beam', 'northflank', 'e2b', 'blaxel', 'daytona', 'cloudflare', 'modal', 'vercel'];
  const picks = list.map(({ id, name }) => ({
    name, text: facts[id].pick,
    href: own.includes(id) ? `/compare/${id}/` : id === 'sprites' ? '/compare/fly/' : undefined,
  }));
  return { tables, picks };
}

export const LEFT_OUT = 'Two names are missing from the tables. [Runloop](/compare/runloop/) ended support in November 2026. Koyeb’s site turned our page reader away on 1 January 2027, so we print nothing about it. Daytona’s rows are for v2, because new accounts [can’t create CPU sandboxes on v0](https://www.daytona.com/docs/v0/limits#new-accounts). v2 has no archive, no custom API address and no SSH access tokens. Daytona [lists each call that changes](https://github.com/daytona/clients/blob/main/upgrade/MIGRATION.md).';
export const SOURCES = `Every linked figure was read on its provider’s page on ${CHECKED}. “Not stated” means we found no figure there. Tangle is ours, so check its row first. Found a wrong cell? [Open an issue](https://github.com/tangle-network/tangle-website/issues).`;
export async function whichSandboxMarkdown() {
  const { tables, picks } = await whichSandbox();
  const table = ({ head, rows }: Table) => [
    `| ${head.map(mdCell).join(' | ')} |`, `|${head.map(() => '---').join('|')}|`,
    ...rows.map((cells) => `| ${cells.map(mdCell).join(' | ')} |`),
  ];
  const [first, ...rest] = tables;
  return [
    `# ${H1}`, '', `Page: https://tangle.tools${PATH}`, '', ANSWER, '', SOURCES, '',
    `## ${first.title}`, '', `Checked ${CHECKED}.`, '', ...table(first), '',
    '## When each one is the better choice', '', ...picks.map((p) => `- **${p.name}.** ${p.text}${p.href ? ` [Compared with Tangle](${p.href}).` : ''}`), '',
    ...rest.flatMap((t) => [`## ${t.title}`, '', ...(t.text ? [t.text, ''] : []), `Checked ${CHECKED}.`, '', ...table(t), '']),
    LEFT_OUT, '', startNowMarkdown('compare-ai-agent-sandbox-providers-md'),
  ].join('\n').replaceAll('](/', '](https://tangle.tools/');
}
