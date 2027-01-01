// /sandbox-prices.json: the table on /guides/cheapest-sandbox-per-vcpu-hour/ as plain data, at an address that stays.
import type { APIRoute } from 'astro';
import { tangleFacts } from '../data/facts';
import { MACHINE, sandboxPrices } from '../data/sandbox-prices';

const PAGE = '/guides/cheapest-sandbox-per-vcpu-hour/';

export const GET: APIRoute = async ({ site }) => {
  const prices = sandboxPrices((await tangleFacts()).rate);
  return Response.json({
    title: `Tangle beside ${prices.length - 1} providers`,
    page: new URL(PAGE, site).href,
    more_providers: new URL('/compare/ai-agent-sandbox-providers/', site).href,
    published_by: 'Tangle, which sells one of these sandboxes',
    quote: 'Free to quote and reuse. Please link to the page.',
    machine: { vcpu: MACHINE.cpu, memory_gib: MACHINE.memoryGB, disk_gb: MACHINE.diskGB, processors: 'busy for the whole hour' },
    method: 'Each provider\'s published rates multiplied by that machine. One physical core counts as two vCPUs. Plan fees, taxes, network traffic, credits and model calls are left out. Where a provider sells fixed machines the size differs, and "covers" says so.',
    currency: 'USD',
    prices: prices.map(({ name, hourly, covers, src, read }) => ({
      provider: name, usd_per_hour: Number(hourly.toFixed(4)), covers, source: src, read: read || 'live rate card, when this site was built',
    })),
  });
};
