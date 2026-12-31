// One machine at 13 providers: 4 vCPU, 8 GiB of memory and 40 GB of disk for an hour, with the processors busy throughout.
// Each amount is worked out here from the rates on the provider's own page, so a changed rate is one edit.
// Where a provider prices a physical core, one core counts as two vCPUs.
import type { TangleFacts } from './facts';
import { hourLabel, hourlyPrice } from './sandbox-hour.mjs';

export const MACHINE = { cpu: 4, memoryGB: 8, diskGB: 40 };
export const MACHINE_LABEL = `${MACHINE.cpu} vCPU, ${MACHINE.memoryGB} GiB of memory and ${MACHINE.diskGB} GB of disk`;
const READ = '30 December 2026';
const { cpu, memoryGB, diskGB } = MACHINE;
const MONTH = 730, HOUR = 3600;

export interface SandboxPrice { id: string; name: string; hourly: number; covers: string; src: string; read: string }

/** Each provider's own icon. Cloudflare's is in the shared mark catalog, which finds it by name. */
export const providerLogos: Record<string, string> = Object.fromEntries(Object.entries({
  upstash: 'price/upstash.png', boat: 'boat.svg', beam: 'price/beam.svg', northflank: 'price/northflank.png', e2b: 'price/e2b.svg',
  daytona: 'price/daytona.png', blaxel: 'price/blaxel.svg', fly: 'price/fly.png', modal: 'price/modal.svg', runloop: 'price/runloop.png',
  vercel: 'price/vercel.svg', tangle: 'price/tangle-knot.svg',
}).map(([id, file]) => [id, `/images/providers/${file}`]));

const rivals: SandboxPrice[] = [
  { id: 'upstash', name: 'Upstash Box', hourly: 0.0222, covers: 'Its Medium box, kept alive, with at most 20 GB of disk.', src: 'https://upstash.com/pricing/box', read: READ },
  { id: 'boat', name: 'boat.dev', hourly: 0.036, covers: 'Its default machine, with 51 GB of disk. Plans start at $20 a month.', src: 'https://docs.boat.dev/pricing.md', read: READ },
  { id: 'beam', name: 'Beam', hourly: cpu * 0.011 + memoryGB * 0.0055, covers: 'Shared processors. New accounts start on its Performance tier, at $0.28 for this size. Disk is not billed yet.', src: 'https://www.beam.cloud/pricing', read: READ },
  { id: 'northflank', name: 'Northflank', hourly: cpu * 0.01667 + memoryGB * 0.00833, covers: 'Temporary disk is free.', src: 'https://northflank.com/pricing', read: READ },
  { id: 'e2b', name: 'E2B', hourly: HOUR * (cpu * 0.000014 + memoryGB * 0.0000045), covers: 'Processors and memory. Its page gives no price for 40 GB of disk.', src: 'https://e2b.dev/pricing', read: READ },
  { id: 'daytona', name: 'Daytona', hourly: (cpu / 2) * 0.101 + memoryGB * 0.0162, covers: 'On demand, on its AMD Zen 3 processors. Its page opens on a lower rate for machines it can interrupt.', src: 'https://www.daytona.io/pricing', read: READ },
  { id: 'blaxel', name: 'Blaxel', hourly: HOUR * memoryGB * 0.0000115 + (diskGB * 0.12) / MONTH, covers: 'Priced by memory, with the disk as a volume.', src: 'https://blaxel.ai/pricing', read: READ },
  { id: 'fly', name: 'Fly.io Sprites', hourly: cpu * 0.0385 + memoryGB * 0.021875 + diskGB * 0.000683, covers: 'Bills the processor time used, so an idle hour costs less.', src: 'https://fly.io/sprites/', read: READ },
  { id: 'cloudflare', name: 'Cloudflare', hourly: HOUR * (cpu * 0.00002 + 12 * 0.0000025 + 20 * 0.00000007), covers: 'Its standard-4 machine: 4 vCPU, 12 GiB and 20 GB. Bills the processor time used, so an idle hour costs less.', src: 'https://developers.cloudflare.com/containers/platform/pricing/', read: READ },
  { id: 'modal', name: 'Modal', hourly: HOUR * ((cpu / 2) * 0.00003942 + memoryGB * 0.00000667), covers: 'Processors and memory at the sandbox rate.', src: 'https://modal.com/pricing', read: READ },
  { id: 'runloop', name: 'Runloop', hourly: cpu * 0.108 + memoryGB * 0.0252 + diskGB * 0.00034236, covers: 'Its price page showed no rates on 30 December 2026, so this is the earlier reading.', src: 'https://runloop.ai/pricing', read: '16 November 2026' },
  { id: 'vercel', name: 'Vercel Sandbox', hourly: cpu * 0.128 + memoryGB * 0.0212 + (diskGB * 0.05) / MONTH, covers: 'Bills the processor time used, so an idle hour costs less.', src: 'https://vercel.com/docs/sandbox/pricing', read: READ },
];

/** Every provider, lowest price first. Tangle's row is worked out from the live rate card when the site is built. */
export function sandboxPrices(rate: TangleFacts['rate']): SandboxPrice[] {
  const { dedicatedCpuCoreHourUsd: dedicated } = rate;
  return [...rivals, {
    id: 'tangle', name: 'Tangle', hourly: hourlyPrice(rate, cpu, memoryGB, diskGB),
    covers: 'Shared processors.' + (dedicated === undefined ? '' : ` With dedicated processors it is ${hourLabel(hourlyPrice(rate, cpu, memoryGB, diskGB, true))}.`),
    src: 'https://sandbox.tangle.tools/v1/pricing/sandboxes', read: '',
  }].sort((a, b) => a.hourly - b.hourly);
}
