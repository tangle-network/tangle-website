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
export const DESCRIPTION = 'Run Claude Code, Codex or OpenCode in a sandbox under one dollar cap. Prices, start times, run limits, isolation and regions at 15 providers, with sources.';
export const H1 = 'Which sandbox for my agent?';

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
    { id: 'blaxel', name: 'Blaxel (now Baseten Sandboxes)', cpu: 'Included with memory', memory: usd(HOUR * 0.0000115), billed: 'Memory while awake', busy: HOUR * gib * 0.0000115, waiting: HOUR * gib * 0.0000115, how: `Blaxel’s price, only while something stays connected. On Baseten’s own price page [the busy hour](https://www.baseten.co/pricing/) is ${usd(cpu * 0.0655 + gib * 0.0211)}.`, src: 'https://blaxel.ai/pricing' },
    { id: 'daytona', name: 'Daytona', cpu: '$0.1008 for a core of 2 vCPU', memory: '$0.0162', billed: 'Time running', busy: (cpu / 2) * 0.1008 + gib * 0.0162, waiting: (cpu / 2) * 0.1008 + gib * 0.0162, how: 'On demand, on AMD Zen 3. A machine it may interrupt costs 30% less.', src: 'https://www.daytona.com/pricing' },
    { id: 'sprites', name: 'Fly.io Sprites', cpu: '$0.0385 while busy', memory: '$0.021875', billed: 'Processor time and memory used', busy: cpu * 0.0385 + sprites, waiting: activeCpu * 0.0385 + sprites, how: 'On Sprites 2, with all 4 GiB in use. Asleep, it bills only stored data.', src: 'https://docs.fly.io/sprites/sprites-2/overview' },
    { id: 'namespace', name: 'Namespace', cpu: '$0.09 with 2 GB of memory', memory: 'Included', billed: 'Time running, by the minute', busy: 60 * 0.003, waiting: 60 * 0.003, how: `An Instance, which has no pause. Inside a monthly plan it is ${usd(60 * 0.002)}. A Devbox, which keeps its files, starts at ${usd(60 * 0.004)}.`, src: 'https://namespace.so/pricing' },
    { id: 'cloudflare', name: 'Cloudflare', cpu: '$0.072 while busy', memory: '$0.009', billed: 'Processor time used, memory and disk while running', busy: HOUR * cpu * 0.00002 + cloudflare, waiting: HOUR * activeCpu * 0.00002 + cloudflare, how: 'A custom size, past the monthly allowance. Needs the $5 Workers plan.', src: 'https://developers.cloudflare.com/containers/platform/pricing/' },
    { id: 'tensorlake', name: 'Tensorlake', cpu: '$0.07 while busy', memory: '$0.015', billed: 'Processor time used, and a fifth of it when idle', busy: cpu * 0.07 + gib * 0.015 + disk * 0.0002, waiting: (activeCpu + cpu * 0.2 * (1 - active)) * 0.07 + gib * 0.015 + disk * 0.0002, how: `On credits. On the $250 plan the busy hour is ${usd(cpu * 0.042 + gib * 0.009 + disk * 0.0001)}.`, src: 'https://www.tensorlake.ai/pricing' },
    { id: 'modal', name: 'Modal', cpu: `${usd(modal.core)} for a core of 2 vCPU`, memory: usd(modal.gib), billed: 'What you reserve or use, whichever is higher', busy: (cpu / 2) * modal.core + gib * modal.gib, waiting: ((activeCpu / 2) + 0.125 * (1 - active)) * modal.core + gib * modal.gib, how: 'With no processors reserved, an idle sandbox bills an eighth of a core.', src: 'https://modal.com/pricing' },
    { id: 'vercel', name: 'Vercel Sandbox', cpu: '$0.128 while busy', memory: '$0.0212', billed: 'Processor time used, memory while running', busy: cpu * 0.128 + gib * 0.0212, waiting: activeCpu * 0.128 + gib * 0.0212, how: 'In its Washington region. Most others cost more.', src: 'https://vercel.com/docs/sandbox/pricing' },
  ].sort((a, b) => a.busy - b.busy);
};

// https://www.computesdk.com/benchmarks/sandboxes, the boards dated 25 December 2026. How each is scored:
// https://www.computesdk.com/methodology. Northflank is on neither, and Tensorlake has no build time.
const BOARD = 'https://www.computesdk.com/benchmarks/sandboxes';
const measured: Record<string, { build?: number }> = {
  upstash: { build: 54.45 }, boat: { build: 133.88 }, beam: { build: 76.04 },
  tangle: { build: 48.25 }, northflank: {}, freestyle: { build: 112.95 }, e2b: { build: 89.09 },
  blaxel: { build: 56.51 }, daytona: { build: 45.91 }, sprites: { build: 101.11 },
  namespace: { build: 43.25 }, cloudflare: { build: 71.57 }, tensorlake: {},
  modal: { build: 41.8 }, vercel: { build: 99.02 },
};

const NOT_STATED = 'Not stated';
type Cells = { start: string; run: string; pause: string; isolation: string; network: string; regions: string; own: string };

const details = (f: TangleFacts): Record<string, Cells> => ({
  upstash: {
    start: NOT_STATED,
    run: link('No limit for a box kept on. Others pause after 6 idle hours, or 1 on Free', 'https://upstash.com/docs/box/overall/how-it-works'),
    pause: link('Files. Running programs stop', 'https://upstash.com/box'),
    isolation: link('A container each', 'https://upstash.com/docs/box/overall/security'),
    network: link('All, none, or a list of domains and addresses', 'https://upstash.com/docs/box/overall/network-policy'),
    regions: link('1: AWS us-east-1', 'https://upstash.com/box'),
    own: NOT_STATED,
  },
  boat: {
    start: NOT_STATED,
    run: link('30 days at most before it stops itself, or never if you turn that off', 'https://docs.boat.dev/limits'),
    pause: link('The disk, for at least 14 days. Running programs stop, unless you resume within 10 minutes', 'https://docs.boat.dev/concepts'),
    isolation: link('A virtual machine each', 'https://docs.boat.dev/security/isolation'),
    network: link('Open, closed, or a list of domains and addresses. New accounts set limits from the $500 plan', 'https://docs.boat.dev/network-policy'),
    regions: link('Europe and Japan. boat.dev chooses', 'https://docs.boat.dev/compliance'),
    own: NOT_STATED,
  },
  beam: {
    start: link('Half a second', 'https://www.beam.cloud/'),
    run: `${link('No limit', 'https://docs.beam.cloud/v2/sandbox/configuration')} with \`keep_warm_seconds=-1\``,
    pause: link('Its virtual machines keep memory and disk. Sandboxes save snapshots', 'https://docs.beam.cloud/v2/vm/lifecycle'),
    isolation: `${link('A container each', 'https://docs.beam.cloud/v2/vm/overview')}, or a microVM with \`use_vm=True\``,
    network: link('All, none, or a list of hosts and addresses', 'https://docs.beam.cloud/v2/sandbox/networking'),
    regions: link('United States unless you choose another', 'https://docs.beam.cloud/v2/security/security'),
    own: `Yes, at ${link('$0.019', 'https://www.beam.cloud/pricing')} per vCPU-hour and $0.009 per GB-hour in your cloud, or on [your own hardware](https://docs.beam.cloud/v2/scaling/pools)`,
  },
  tangle: {
    start: f.bench.create ? link(f.bench.create.replace(/^a m/, 'M'), 'https://tangle.tools/benchmarks/') : link('Our benchmarks', 'https://tangle.tools/benchmarks/'),
run: `${link(f.plans.payGo.run ? `As long as your budget lasts, ${f.plans.payGo.run} at most. 1 hour unless you set it` : 'As long as your budget lasts. 1 hour unless you set it', 'https://docs.tangle.tools/sandbox/limits#coding-agent-runs')}. Idle, it [stops itself](https://docs.tangle.tools/sandbox/lifecycle#timers-that-stop-or-delete-a-sandbox) within 30 minutes`,
    pause: `${link('Files in the home folder', 'https://docs.tangle.tools/sandbox/lifecycle')}, for ${link('at least 30 days with credit, 7 once it runs out', 'https://docs.tangle.tools/sandbox/cost#stopped-sandboxes-and-snapshots')}. Running programs stop`,
    isolation: link('Firecracker microVMs and Docker containers. Name the Firecracker runtime and you get it or an error.', 'https://docs.tangle.tools/sandbox/lifecycle'),
    network: link('Open, a list of hosts, or blocked. Change it while the agent works', 'https://docs.tangle.tools/sandbox/egress'),
    regions: link('Europe and the United States', 'https://tangle.tools/benchmarks/'),
    own: link('On request', 'https://tangle.tools/llms.txt'),
  },
  northflank: {
    start: link('0.8 seconds', 'https://northflank.com/product/sandboxes'),
    run: link('No limit. It runs until you delete it', 'https://northflank.com/product/sandboxes'),
    pause: link('Files on an attached volume. Running programs stop', 'https://northflank.com/docs/v1/application/sandboxes/configure-and-manage-sandboxes'),
    isolation: link('A microVM each, or gVisor with a graphics card', 'https://northflank.com/docs/v1/application/sandboxes/sandboxes-on-northflank-cloud'),
    network: link('Rules by domain and address range', 'https://northflank.com/product/sandboxes'),
    regions: link('17', 'https://northflank.com/docs/v1/application/run/deploy-to-a-region'),
    own: `Yes, at ${link('$0.02083', 'https://northflank.com/pricing')} per node vCPU-hour`,
  },
  freestyle: {
    start: link('65 ms', 'https://www.freestyle.sh/'),
    run: link('Days or weeks, by its own account', 'https://www.freestyle.sh/'),
    pause: link('Memory, running programs and files', 'https://www.freestyle.sh/docs/vms/lifecycle'),
    isolation: link('A virtual machine each', 'https://www.freestyle.sh/docs/vms'),
    network: link('Closed until your firewall rules allow it', 'https://www.freestyle.sh/docs/vms/network/firewall'),
    regions: NOT_STATED,
    own: link('No, but it rents you dedicated servers', 'https://www.freestyle.sh/metal'),
  },
  e2b: {
    start: NOT_STATED,
    run: link('1 hour on Hobby, 24 hours on Pro, longer on Enterprise. A pause starts the count again', 'https://docs.e2b.dev/faq/sandbox-lifetime'),
    pause: link('Memory, running programs and files, until you delete it', 'https://docs.e2b.dev/sandbox/persistence'),
    isolation: link('A Firecracker microVM each', 'https://github.com/e2b-dev/runtime'),
    network: link('On, off, or lists of domains and addresses', 'https://docs.e2b.dev/network/internet-access'),
    regions: `${link('Several', 'https://docs.e2b.dev/faq/migrate-between-regions')}, with ${link('Europe on request', 'https://docs.e2b.dev/faq/eu-region')}`,
    own: link('Yes, yourself or in your cloud on Enterprise', 'https://docs.e2b.dev/byoc'),
  },
  blaxel: {
    start: link('Wakes in under 25 ms', 'https://docs.blaxel.ai/Sandboxes/Overview'),
    run: link('No limit on higher tiers. Deleted after 7 days on tier 0, 30 on tier 1', 'https://docs.blaxel.ai/Sandboxes/Expiration'),
    pause: link('Memory, running programs and files', 'https://docs.blaxel.ai/Sandboxes/Overview'),
    isolation: link('A virtual machine each', 'https://docs.blaxel.ai/Sandboxes/Overview'),
    network: link('Lists of allowed and forbidden domains', 'https://docs.blaxel.ai/Sandboxes/Dedicated-proxy-network'),
    regions: link('4: Oregon, Virginia, London, Frankfurt', 'https://docs.blaxel.ai/Infrastructure/Regions'),
    own: 'On request',
  },
  // Daytona v2 only. Its older docs, under daytona.io/docs/en, describe v0: containers by default, and no pause for them.
  daytona: {
    start: link('Under 90 ms', 'https://www.daytona.com/'),
    run: link('24 hours on Starter, 48 on Team', 'https://www.daytona.com/docs/limits'),
    pause: link('Memory, running programs and files, if you create it as persistent', 'https://www.daytona.com/docs/persistence'),
    isolation: link('A virtual machine each', 'https://www.daytona.com/docs/isolation'),
    network: link('Open, none, or lists of domains and addresses', 'https://www.daytona.com/docs/network-limits'),
    regions: link('12 places in the United States and Europe, for 1.15 to 2 times the price', 'https://www.daytona.com/docs/regions'),
    own: link('Yes, on Enterprise', 'https://www.daytona.com/docs/bring-your-own-compute'),
  },
  sprites: {
    start: NOT_STATED,
    run: link('No limit once you turn off sleep', 'https://docs.fly.io/sprites/keeping-sprites-running'),
    pause: link('Memory, running programs and files, with 16 GB of memory or less', 'https://docs.fly.io/sprites/concepts/lifecycle'),
    isolation: link('A microVM each', 'https://docs.fly.io/sprites/'),
    network: link('Open, none, or rules by domain and address', 'https://docs.fly.io/sprites/sprites-2/egress-policies'),
    regions: link('1: Virginia', 'https://docs.fly.io/sprites/sprites-2/overview'),
    own: NOT_STATED,
  },
  namespace: {
    start: NOT_STATED,
    run: link('A Devbox: 3 hours on Developer, 24 hours on Business', 'https://namespace.so/docs/devbox/lifecycle'),
    pause: link('A Devbox keeps files, and running programs stop. An Instance is deleted at its deadline', 'https://namespace.so/docs/devbox/persistence'),
    isolation: link('A virtual machine each', 'https://namespace.so/docs/platform/instances/'),
    network: link('A list of allowed domains', 'https://namespace.so/docs/platform/instances/egress-policy'),
    regions: link('You choose a continent or a datacenter', 'https://namespace.so/docs/platform/instances/machines'), own: NOT_STATED,
  },
  cloudflare: {
    start: link('1 to 3 seconds', 'https://developers.cloudflare.com/containers/faq/'),
    run: link('Stops 6 hours after the last request at the latest, unless your code keeps it awake', 'https://developers.cloudflare.com/sandbox/concepts/lifetime/'),
    pause: link('Files, if you save a snapshot (beta). Running programs stop', 'https://developers.cloudflare.com/containers/guides/snapshots/'),
    isolation: link('A microVM each', 'https://developers.cloudflare.com/sandbox/'),
    network: link('On, or only the hosts your Worker lets through', 'https://developers.cloudflare.com/containers/configuration/outbound-traffic/'),
    regions: link('Cloudflare picks the place. You can require a jurisdiction', 'https://developers.cloudflare.com/containers/concepts/placement/'),
    own: NOT_STATED,
  },
  tensorlake: {
    start: link('Hundreds of milliseconds', 'https://docs.tensorlake.ai/sandboxes/introduction'),
    run: link('2 hours free, 24 hours on credits, no limit on Pro', 'https://docs.tensorlake.ai/faqs/pricing-limits-faq'),
    pause: link('Memory, running programs and files, if you named it', 'https://docs.tensorlake.ai/sandboxes/lifecycle'),
    isolation: link('A microVM each', 'https://docs.tensorlake.ai/sandboxes/introduction'),
    network: link('Lists of domains and addresses, in and out', 'https://docs.tensorlake.ai/sandboxes/firewalls'),
    regions: NOT_STATED,
    own: link('Yes, in your AWS account once enabled', 'https://docs.tensorlake.ai/platform/self-hosted-compute/aws'),
  },
  modal: {
    start: link('Under a second', 'https://modal.com/products/sandboxes'),
    run: link('24 hours', 'https://modal.com/docs/guide/sandboxes'),
    pause: link('Files, for 30 days unless you change it. Memory snapshots are an alpha and last 7', 'https://modal.com/docs/guide/sandbox-snapshots'),
    isolation: link('gVisor containers, or microVMs', 'https://modal.com/docs/guide/sandboxes'),
    network: link('Open, none, or lists of domains and addresses', 'https://modal.com/docs/guide/sandbox-networking'),
    regions: link('You choose, for 1.15 to 1.75 times the price', 'https://modal.com/docs/guide/region-selection'),
    own: NOT_STATED,
  },
  vercel: {
    start: link('Under 300 ms', 'https://vercel.com/sandbox'),
    run: link('45 minutes on Hobby, 24 hours on Pro. A stop starts the count again', 'https://vercel.com/sandbox'),
    pause: link('Files. Running programs stop', 'https://vercel.com/docs/sandbox/concepts/persistent-sandboxes'),
    isolation: link('A Firecracker microVM each', 'https://vercel.com/docs/sandbox/concepts/security'),
    network: link('Open, none, or lists of domains and addresses', 'https://vercel.com/docs/sandbox/concepts/firewall'),
    regions: link('19', 'https://vercel.com/docs/sandbox/concepts/regions'),
    own: NOT_STATED,
  },
});

/** How many of the others cost more than Tangle in the busy and in the waiting hour. */
const dearerThanUs = (list: Provider[]) => {
  const us = list.find((p) => p.id === 'tangle')!;
  return list.filter((p) => p.busy > us.busy && p.waiting > us.waiting).length;
};

/**
 * What somebody who runs coding agents needs, and what Tangle gives them. The cap claim was checked on 1 January 2027 at the
 * providers here that sell machines and model calls both: Modal (modal.com/docs/guide/budgets) and Baseten
 * (docs.baseten.co/organization/billing) cap a workspace or its models by the month, Vercel caps its gateway apart from
 * sandboxes (vercel.com/docs/spend-management), and Cloudflare's account alert stops nothing.
 */
const jobs = (list: Provider[], dedicated: string): [string, string][] => {
  const hour = (id: string) => list.find((p) => p.id === id)!;
  const us = hour('tangle'), dearer = dearerThanUs(list);
  return [
    ['Claude Code, Codex or OpenCode in the cloud', 'They come installed, with eight more agents, and [one word switches between them](/guides/claude-code-codex-one-api/). One call hands over the task and returns the result and the tokens used.'],
    ['One dollar cap for the whole job', 'Each sandbox gets [its own cap](https://docs.tangle.tools/sandbox/cost) over the machine and its model calls through Tangle Router, together. We found no other provider here with a cap like it.'],
    ['Agents that run all day for less', `${usd(us.busy)} an hour for 2 vCPU and 4 GiB on shared processors, ${dedicated} on dedicated ones. On shared processors that undercuts ${dearer} of the other ${list.length - 1}, whether the agent computes or waits. E2B charges ${usd(hour('e2b').busy)}, Daytona ${usd(hour('daytona').busy)}.`],
    ['Code from strangers', '[Name the Firecracker runtime](https://docs.tangle.tools/sandbox/lifecycle) and you get it or an error.'],
    ['An agent that works for days', 'Set the run as long as you like. There is [no upper limit](https://docs.tangle.tools/sandbox/limits#coding-agent-runs), and your budget has the last word.'],
    ['A repository to install and check', `[${Math.round(measured.tangle.build!)} seconds](${BOARD}) for a real install and typecheck, measured by ComputeSDK on 25 December 2026.`],
    ['An agent you come back to', 'Stop it and pay [nothing for processors, memory or disk](https://docs.tangle.tools/sandbox/cost#stopped-sandboxes-and-snapshots). Its files wait at least 30 days while you have credit.'],
    ['An agent that may reach only what you allow', 'Open the network, allow a list of hosts or block it, and [change that while the agent works](https://docs.tangle.tools/sandbox/egress).'],
    ['Your own servers', 'We set Tangle up on your servers [on request](https://tangle.tools/llms.txt).'],
  ];
};

export interface Table { id: string; title: string; text?: string; head: string[]; rows: string[][] }

export async function whichSandbox() {
  const f = await tangleFacts();
  const all = providers(f), facts = details(f);
  const list = [...all.filter((p) => p.id === 'tangle'), ...all.filter((p) => p.id !== 'tangle')];
  const row = (...keys: (keyof Cells)[]) => list.map(({ id, name }) => [name, ...keys.map((key) => facts[id][key])]);
  const dedicated = usd(hourlyPrice(f.rate, cpu, gib, disk, true));
  const tables: Table[] = [
    { id: 'jobs', title: 'What your agent gets on Tangle', head: ['What you need', 'What you get'], rows: jobs(list, dedicated) },
    {
      id: 'hour', title: 'The same hour at every provider',
      text: 'The machine has 2 vCPU, 4 GiB of memory and 10 GB of disk. In the busy hour both processors work for 60 minutes. In the waiting hour they work for 5 and sit idle for 55 while a model answers. One-time credits, such as the $100 on E2B Hobby, are left out. Tangle comes first, then the others by price.',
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
      text: 'The provider’s own figure is its claim. The build was measured by [ComputeSDK](https://www.computesdk.com/methodology) on 25 December 2026: install the tools, clone a repository, install its packages and typecheck it. ComputeSDK does not say which machine size each provider got.',
      head: ['Provider', 'Own figure for a start', 'The build, seconds'],
      rows: list.map(({ id, name }) => {
        const { build } = measured[id];
        return [name, facts[id].start, build === undefined ? 'Not measured' : link(build.toFixed(1), BOARD)];
      }),
    },
    { id: 'pause', title: 'How long it runs and what a pause keeps', head: ['Provider', 'Longest run', 'What a pause keeps'], rows: row('run', 'pause') },
    { id: 'isolation', title: 'Isolation, network, regions and your own servers', head: ['Provider', 'Isolation', 'Outgoing network', 'Regions', 'On your servers'], rows: row('isolation', 'network', 'regions', 'own') },
  ];
  const compared = ['upstash', 'boat', 'beam', 'northflank', 'e2b', 'blaxel', 'daytona', 'cloudflare', 'modal', 'vercel'];
  const pages: Record<string, string> = Object.fromEntries(list.flatMap(({ id, name }) => (compared.includes(id) ? [[name, `/compare/${id}/`]] : id === 'sprites' ? [[name, '/compare/fly/']] : [])));
  const hour = (id: string) => usd(list.find((p) => p.id === id)!.busy);
  const answer = `For Claude Code, Codex or OpenCode, start with Tangle. They come installed, and each sandbox gets one dollar cap over its machine and its model calls through Tangle Router. We found no other provider here that does both. A busy hour costs ${hour('tangle')} on shared processors, less than at ${dearerThanUs(list)} of the other ${list.length - 1}, and ${dedicated} on dedicated ones. E2B charges ${hour('e2b')}, Modal ${hour('modal')}.`;
  return { answer, tables, pages };
}

export const LEFT_OUT = 'Daytona’s rows are for v2. [Runloop](/compare/runloop/) ended support in November 2026. Koyeb’s site would not open for our check.';
export const SOURCES = `Every linked figure was read on its provider’s page on ${CHECKED}. “Not stated” means we found no figure there. We make Tangle. Found a wrong cell? [Open an issue](https://github.com/tangle-network/tangle-website/issues).`;
export async function whichSandboxMarkdown() {
  const { answer, tables, pages } = await whichSandbox();
  const table = ({ head, rows }: Table) => [
    `| ${head.map(mdCell).join(' | ')} |`, `|${head.map(() => '---').join('|')}|`,
    ...rows.map(([name, ...cells]) => `| ${[pages[name] ? link(name, pages[name]) : name, ...cells].map(mdCell).join(' | ')} |`),
  ];
  const [first, ...rest] = tables;
  return [
    `# ${H1}`, '', `Page: https://tangle.tools${PATH}`, '', answer, '', SOURCES, '',
    `## ${first.title}`, '', `Checked ${CHECKED}.`, '', ...table(first), '',
    ...rest.flatMap((t) => [`## ${t.title}`, '', ...(t.text ? [t.text, ''] : []), `Checked ${CHECKED}.`, '', ...table(t), '']),
    LEFT_OUT, '', startNowMarkdown('compare-ai-agent-sandbox-providers-md'),
  ].join('\n').replaceAll('](/', '](https://tangle.tools/');
}
