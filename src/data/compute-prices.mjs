// Public USD compute and disk prices. `read` is the UTC day each provider's page was last read. Compare usage at
// full load, before subscriptions, credits, network, I/O and model calls. Use
// a disk per sandbox, plus the same account-wide volume storage on every row.
// Tangle general pool and volumeStorage: https://sandbox.tangle.tools/v1/pricing/sandboxes
// Attached volume bytes are already part of a sandbox's disk. Only the
// detached balance accrues a separate fee: https://docs.tangle.tools/sandbox/volumes
import { e2bHourly } from './e2b-bill.mjs';
import { shapes } from './sandbox-sizes.mjs';
import { priceLines } from './price-lines.mjs';

const READ = '2026-12-31';
const sources = {
  ec2: { src: 'https://aws.amazon.com/ec2/pricing/on-demand/', read: READ },
  northflank: { src: 'https://northflank.com/pricing', read: READ },
  e2b: { src: 'https://e2b.dev/pricing', read: READ },
  daytona: { src: 'https://www.daytona.io/pricing', read: READ },
  modal: { src: 'https://modal.com/pricing', read: READ },
  vercel: { src: 'https://vercel.com/docs/sandbox/pricing', read: READ },
};
/** The day of the oldest reading in the table, written out. */
export const PRICES_READ = new Date(Object.values(sources).map(({ read }) => read).sort()[0])
  .toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

// Linux On-Demand, us-east-1, Shared, BoxUsage, RunInstances, no software.
// https://aws.amazon.com/ec2/pricing/on-demand/
// https://aws.amazon.com/ebs/pricing/
// https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonEC2/20261219005551/us-east-1/index.csv
// Icon: https://raw.githubusercontent.com/awslabs/aws-icons-for-plantuml/main/dist/Compute/EC2.png
// Single-AZ gp3, SKU JG3KUJMBRGHV3N8G. Keep the disk between starts.
// C7a, M7a and R7a sizes within /v1/pricing/limits, never the next size up.
const gp3 = 0.08;
const instances = [
  { cpu: 1, memory: 2, instance: 'c7a.medium', hourlyUsd: 0.05132 },
  { cpu: 2, memory: 4, instance: 'c7a.large', hourlyUsd: 0.10264 },
  { cpu: 4, memory: 8, instance: 'c7a.xlarge', hourlyUsd: 0.20528 },
  { cpu: 8, memory: 16, instance: 'c7a.2xlarge', hourlyUsd: 0.41056 },
  { cpu: 16, memory: 32, instance: 'c7a.4xlarge', hourlyUsd: 0.82112 },
  { cpu: 1, memory: 4, instance: 'm7a.medium', hourlyUsd: 0.05796 },
  { cpu: 2, memory: 8, instance: 'm7a.large', hourlyUsd: 0.11592 },
  { cpu: 4, memory: 16, instance: 'm7a.xlarge', hourlyUsd: 0.23184 },
  { cpu: 8, memory: 32, instance: 'm7a.2xlarge', hourlyUsd: 0.46368 },
  { cpu: 1, memory: 8, instance: 'r7a.medium', hourlyUsd: 0.07608 },
  { cpu: 2, memory: 16, instance: 'r7a.large', hourlyUsd: 0.15215 },
  { cpu: 4, memory: 32, instance: 'r7a.xlarge', hourlyUsd: 0.3043 },
];

// https://northflank.com/pricing — ephemeral disk free and not persisted, persistent NVMe per GiB-month.
// https://northflank.com/docs/v1/application/billing/resource-plans-and-quotas — default quota per instance:
// 8 vCPU, 16 GiB memory and 2 GiB of ephemeral storage. Northflank support raises a quota on request.
// Use the named machine's published hourly price where available. The rounded
// per-resource prices do not add up to its list price.
const northflank = {
  hourly: new Map([['1/2', 0.03333], ['2/4', 0.06667], ['4/8', 0.13], ['8/16', 0.27]]),
  otherSizes: new Set(['1/1', '1/4', '2/8', '2/16', '4/16', '8/8', '8/24', '8/32', '12/24', '16/32']),
  cpu: 0.01667, ram: 0.00833, volume: 0.11657,
  defaultCpu: 8, defaultMemory: 16, defaultDisk: 2,
};

// https://e2b.dev/pricing — per second in e2b-bill.mjs. Disk is free. No listed price for durable volumes.
// https://docs.e2b.dev/template/build — a Pro sandbox starts with 20 GiB; building the template can ask for up to 50 GiB.
const e2b = { cpus: [1, 2, 4, 6, 8, 16, 32], memory: [1, 2, 4, 8, 16, 32], defaultDisk: 20, disk: 50 };

// https://www.daytona.io/pricing, "On-demand" — Linux per physical core of AMD Zen 3 (2 vCPUs) and per GiB-hour.
// The core rate is worked out from the page's 30% off rate, $0.0706: $0.1008 * 0.7 = $0.07056.
// Ephemeral SSD is $0.000, and its own estimator counts disk at $0. Persistent block disk is $0.000108 per GiB-hour.
// https://www.daytona.io/docs/billing/ — reserved disk still bills while stopped.
// https://www.daytona.io/docs/volumes/ — shared volumes included.
const daytona = { core: 0.1008, ram: 0.0162 };

// https://modal.com/pricing — non-preemptible Sandbox, 2 vCPUs per physical core,
// per second. Volumes per GiB-month after the first 1 TiB. Root disk included up to the fixed limit.
// https://modal.com/docs/guide/sandbox-resources
const modal = { core: 0.00003942, ram: 0.00000667, disk: 512, volume: 0.09, freeVolume: 1024 };

// https://vercel.com/docs/sandbox/pricing — iad1 active vCPU-hour, provisioned
// memory GB-hour, 64 GB local NVMe included, Drive storage per used GB-month.
// https://vercel.com/kb/guide/migrate-from-cloudflare-sandbox-to-vercel-sandbox — 2 GB per vCPU.
const vercel = { cpu: 0.128, ram: 0.0212, ramPerCpu: 2, disk: 64, volume: 0.05 };

const ec2 = { name: 'EC2 On-Demand', logo: '/images/providers/price/ec2.png', ...sources.ec2 };

/** @param {number} cpu @param {number} memory */
function hourlyPrices(cpu, memory) {
  const key = `${cpu}/${memory}`;
  return [
    { name: 'Northflank', logo: '/images/providers/price/northflank.png', ...sources.northflank,
      hourlyUsd: northflank.hourly.get(key) ?? cpu * northflank.cpu + memory * northflank.ram },
    { name: 'E2B', logo: '/images/providers/price/e2b.svg', ...sources.e2b, hourlyUsd: e2bHourly(cpu, memory) },
    { name: 'Daytona', logo: '/images/providers/price/daytona.png', ...sources.daytona, hourlyUsd: cpu / 2 * daytona.core + memory * daytona.ram },
    { name: 'Modal', logo: '/images/providers/price/modal.svg', ...sources.modal, hourlyUsd: 3600 * (cpu / 2 * modal.core + memory * modal.ram) },
    { name: 'Vercel Sandbox', logo: '/images/providers/price/vercel.svg', ...sources.vercel, hourlyUsd: cpu * vercel.cpu + memory * vercel.ram },
  ];
}

// The existing home PriceDay also reads the base CPU and memory prices.
export const machines = shapes.map(({ cpu, memory }) => {
  const match = instances.find(row => row.cpu === cpu && row.memory === memory);
  if (!match) throw new Error('Missing EC2 price for a named shape');
  return { cpu, memory, ec2: { ...ec2, instance: match.instance, hourlyUsd: match.hourlyUsd },
    sandboxes: hourlyPrices(cpu, memory) };
});

/** @param {number} hourlyUsd */
export function tanglePrice(hourlyUsd) {
  return { name: 'Tangle', logo: '/images/providers/price/tangle-knot.svg', hourlyUsd, ours: true };
}

/**
 * Whole microdollars avoid rounding down at half-cent boundaries.
 * @param {{hourlyUsd:number, ours?:boolean}} row
 * @param {number} machineHours
 */
export function computeCost(row, machineHours) {
  if (row.ours) return row.hourlyUsd * machineHours;
  return Math.round(row.hourlyUsd * 1_000_000) * machineHours / 1_000_000;
}

/**
 * @typedef {ReturnType<typeof import('../components/pricing/estimate.mjs').receipt>} Bill
 * @param {{name:string,logo:string,src?:string}} provider
 * @param {number | null} compute
 * @param {number | null} disk
 * @param {number | null} volume
 * @param {string} [detail]
 * @param {string} [diskReason]
 */
function quote(provider, compute, disk, volume, detail = '', diskReason = 'No disk rate') {
  // A missing price is not a free resource. Keep the known components visible.
  const reason = compute == null ? 'No size match' : disk == null ? diskReason : volume == null ? 'No volume rate' : null;
  const total = compute == null || disk == null || volume == null ? null : compute + disk + volume;
  const charges = total == null ? [compute, disk, volume] : priceLines([compute, disk], volume, total);
  return { name: provider.name, logo: provider.logo, src: provider.src, detail, compute: charges[0], disk: charges[1],
    volume: charges[2], total, reason };
}

/** @param {Bill | null} bill */
export function comparisonPrices(bill) {
  if (!bill) {
    const providers = [tanglePrice(0), ec2, ...machines[0].sandboxes];
    return providers.map(provider => quote(provider, null, null, null));
  }
  const { machine, machineHours, periodHours, sandboxes, rates, lines } = bill;
  const { cpu, memory, diskGB, volumeGB } = machine;
  const [north, e, d, m, v] = hourlyPrices(cpu, memory);
  const aws = instances.find(row => row.cpu === cpu && row.memory === memory);
  const size = `${cpu}/${memory}`;
  const nfSize = northflank.hourly.has(size) || northflank.otherSizes.has(size);
  const overLimit = [cpu > northflank.defaultCpu && `${cpu} vCPU`, memory > northflank.defaultMemory && `${memory} GiB memory`,
    diskGB > northflank.defaultDisk && `${diskGB} GiB disk`].filter(Boolean).join(' and ');
  const e2bSize = e2b.cpus.includes(cpu) && e2b.memory.includes(memory);
  const vercelSize = (cpu === 1 || cpu % 2 === 0) && memory === vercel.ramPerCpu * cpu;
  // Normalize GB-month prices to the same month as Tangle's public meter.
  // Block volumes must fit the requested bytes in whole GiB.
  const months = periodHours / rates.volumeStorage.hoursPerMonth;
  const volumeGiB = volumeGB * rates.volumeStorage.bytesPerGb / 2 ** 30;
  const [cpuLine, ramLine, diskLine, minimum, volumeLine] = lines;
  return [
    quote(tanglePrice(bill.hourly), cpuLine.month + ramLine.month + minimum.month, diskLine.month, volumeLine.month,
      `${bill.dedicated ? 'Dedicated' : 'Shared'} CPU · ${diskGB} GiB disk, as set`),
    quote(ec2, aws ? computeCost(aws, machineHours) : null, gp3 * diskGB * sandboxes * months,
      gp3 * Math.ceil(volumeGiB) * months, `${aws?.instance ?? 'Linux, us-east-1'} · EBS disk, as set`),
    quote(north, nfSize ? computeCost(north, machineHours) : null, 0, northflank.volume * Math.ceil(volumeGiB) * months,
      `Starts with ${northflank.defaultDisk} GiB of disk, cleared on restart` + (nfSize && overLimit
        ? `. ${overLimit} needs a limit raise from Northflank support` : '')),
    quote(e, e2bSize ? computeCost(e, machineHours) : null, diskGB <= e2b.disk ? 0 : null, volumeGB ? null : 0,
      `Starts with ${e2b.defaultDisk} GiB of disk on Pro, ${e2b.disk} GiB if you set it`, 'Disk too large'),
    quote(d, computeCost(d, machineHours), 0, 0, 'Temporary disk is free, disk you keep is billed by the hour'),
    quote(m, computeCost(m, machineHours), diskGB <= modal.disk ? 0 : null, Math.max(0, volumeGiB - modal.freeVolume) * modal.volume * months,
      `${modal.disk} GiB of disk included`),
    quote(v, vercelSize ? computeCost(v, machineHours) : null, diskGB <= vercel.disk ? 0 : null, volumeGB * vercel.volume * months,
      `${vercel.disk} GB of disk included`, 'Disk too large'),
  ];
}

/**
 * First whole GiB where EC2 becomes cheaper for this schedule. The minimum
 * charge can also dominate at tiny disk sizes, so compare today's totals first.
 * @param {Bill} bill
 * @param {ReturnType<typeof quote>} aws
 */
export function diskCrossover(bill, aws) {
  if (aws.total == null) return null;
  const { machine, rates, dedicated, machineHours, periodHours, sandboxes, plan } = bill;
  const awsDisk = gp3 * periodHours * sandboxes / rates.volumeStorage.hoursPerMonth;
  const slope = rates.diskGBHourUsd * plan.share * machineHours - awsDisk;
  // Equal disk prices differ only by floating-point rounding.
  if (slope <= awsDisk * 1e-9) return null;
  const cpuRate = dedicated ? rates.dedicatedCpuCoreHourUsd : rates.cpuCoreHourUsd;
  const base = (machine.cpu * cpuRate + machine.memory * rates.memoryGBHourUsd) * plan.share * machineHours;
  const volumes = machine.volumeGB * rates.volumeStorage.usdPerGbMonth * periodHours / rates.volumeStorage.hoursPerMonth;
  const awsBase = aws.total - machine.diskGB * awsDisk;
  return Math.floor((awsBase - base - volumes) / slope) + 1;
}
