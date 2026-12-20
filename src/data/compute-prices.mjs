// List prices in USD, read 2026-12-20 UTC. Compute at full load, excluding
// subscriptions, credits, network and optional storage. Only send the figures to the page.
import { e2bHourly } from './e2b-bill.mjs';

// EC2 On-Demand Linux, us-east-1, shared tenancy, RunInstances, BoxUsage, no software.
// https://aws.amazon.com/ec2/instance-types/c7a/ (one family matches all four CPU/RAM pairs)
// https://aws.amazon.com/ec2/pricing/on-demand/
// https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonEC2/20261219005551/us-east-1/index.csv
// Icon: https://raw.githubusercontent.com/awslabs/aws-icons-for-plantuml/main/dist/Compute/EC2.png
// https://northflank.com/pricing — Northflank Cloud hourly list for nf-compute-100-2,
// nf-compute-200, nf-compute-400 and nf-compute-800-16. Its rounded CPU/RAM rates
// do not add up to the listed machine prices. Use the matching machine in each case.
const instances = [
  { cpu: 1, memory: 2, instance: 'c7a.medium', hourlyUsd: 0.05132, northflank: 0.03333 },
  { cpu: 2, memory: 4, instance: 'c7a.large', hourlyUsd: 0.10264, northflank: 0.06667 },
  { cpu: 4, memory: 8, instance: 'c7a.xlarge', hourlyUsd: 0.20528, northflank: 0.13 },
  { cpu: 8, memory: 16, instance: 'c7a.2xlarge', hourlyUsd: 0.41056, northflank: 0.27 },
];

export const machines = instances.map(({ cpu, memory, instance, hourlyUsd, northflank }) => ({
  cpu, memory,
  ec2: { name: 'EC2 On-Demand', logo: '/images/providers/price/ec2.png', instance, hourlyUsd },
  sandboxes: [
    { name: 'Northflank', logo: '/images/providers/price/northflank.png', hourlyUsd: northflank },
    // https://e2b.dev/pricing — per vCPU-second and GiB-second, shared with the E2B example.
    { name: 'E2B', logo: '/images/providers/price/e2b.svg', hourlyUsd: e2bHourly(cpu, memory) },
    // https://www.daytona.io/pricing — Linux per vCPU-hour and GiB-hour, 5 GiB of disk included.
    { name: 'Daytona', logo: '/images/providers/price/daytona.png', hourlyUsd: cpu * 0.0504 + memory * 0.0162 },
    // https://modal.com/pricing — non-preemptible Sandbox, 2 vCPU per physical core, per second.
    { name: 'Modal', logo: '/images/providers/price/modal.svg', hourlyUsd: 3600 * (cpu / 2 * 0.00003942 + memory * 0.00000667) },
    // https://vercel.com/docs/sandbox/pricing — iad1 active vCPU-hour and provisioned GB-hour.
    // https://vercel.com/kb/guide/migrate-from-cloudflare-sandbox-to-vercel-sandbox — 2 GB per vCPU.
    { name: 'Vercel Sandbox', logo: '/images/providers/price/vercel.svg', hourlyUsd: cpu * 0.128 + memory * 0.0212 },
  ],
}));

/** @param {number} hourlyUsd */
export function tanglePrice(hourlyUsd) {
  return { name: 'Tangle', logo: '/images/providers/price/tangle-knot.svg', hourlyUsd, ours: true };
}

/** @param {typeof machines[number]} machine @param {number} hourly */
export function comparisonPrices(machine, hourly) {
  const dearer = machine.sandboxes.filter((row) => row.hourlyUsd > hourly);
  return [tanglePrice(hourly), machine.ec2, ...dearer];
}

/**
 * Published provider rates fit in whole microdollars. Multiply in that unit
 * so half-cent totals round consistently (375 × $0.05132 is exactly $19.245).
 * The Tangle meter has finer precision and must match the receipt.
 * @param {{ hourlyUsd: number, ours?: boolean }} row
 * @param {number} machineHours
 */
export function computeCost(row, machineHours) {
  if (row.ours) return row.hourlyUsd * machineHours;
  const micros = Math.round(row.hourlyUsd * 1_000_000);
  return micros * machineHours / 1_000_000;
}
