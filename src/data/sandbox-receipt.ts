import type { Rates } from '../components/home/price';
import { machines } from './compute-prices.mjs';
import { hourlyPrice } from './sandbox-hour.mjs';

// Workload examples for the calculator. Sizes follow 'tangle sandbox shapes'.
// Disk is independently editable. A volume stays allocated for the full month.
export const days = 30;
export const examples = [
  { sandboxes: 16, hours: 24, size: 1, disk: 50, volume: 0 },
  { sandboxes: 200, hours: 24, size: 1, disk: 100, volume: 0 },
];
export const sizes = machines.map((machine, index) => ({
  ...machine, name: ['Nano', 'Small', 'Medium', 'Large'][index],
}));
export type Workload = typeof examples[number];

// Public USD list prices, checked 2026-12-20. All machines use the same
// CPU/RAM pair and full utilization. Included capacity must cover the request.
// https://aws.amazon.com/ebs/pricing/ and AmazonEC2 us-east-1 EBS:VolumeUsage.gp3
// https://northflank.com/pricing (mounted NVMe workspace and persistent volume)
// https://e2b.dev/pricing (Pro advertises up to 20 GiB, no larger disk quote)
// https://www.daytona.io/pricing and https://www.daytona.io/docs/volumes/
// https://modal.com/pricing and https://modal.com/docs/guide/sandbox-resources
// https://vercel.com/docs/sandbox/pricing (iad1, drive capacity excludes reads and writes)
const gp3 = .08;
const nvme = .11657;
const e2bDisk = 20;
const daytona = { included: 5, extraGBHour: .000108 };
const modal = { included: 512, volume: .09 };
const vercel = { included: 64, volume: .05 };

export function bill(rates: Rates, job: Workload) {
  const { sandboxes, hours, size, disk, volume } = job;
  const { cpu, memory, ec2, sandboxes: peers } = sizes[size];
  const runtime = sandboxes * hours * days;
  const kept = volume * sandboxes;
  const hourly = hourlyPrice(rates, cpu, memory, disk);
  const cpuCost = cpu * rates.cpuCoreHourUsd * runtime;
  const ramCost = memory * rates.memoryGBHourUsd * runtime;
  const diskCost = disk * rates.diskGBHourUsd * runtime;
  const volumeCost = kept * rates.volumeGBMonthUsd;
  const total = hourly * runtime + volumeCost;
  const floor = Math.max(0, total - cpuCost - ramCost - diskCost - volumeCost);
  const diskMonths = disk * runtime / rates.hoursPerMonth;
  const storage: Record<string, number | string> = {
    [ec2.name]: (diskMonths + kept) * gp3,
    Northflank: (diskMonths + kept) * nvme,
    E2B: disk > e2bDisk ? 'Disk over ' + e2bDisk + ' GB' : volume ? 'No volume rate' : 0,
    Daytona: Math.max(0, disk - daytona.included) * daytona.extraGBHour * runtime,
    Modal: disk > modal.included ? 'Disk over ' + modal.included + ' GB' : kept * modal.volume,
    'Vercel Sandbox': disk > vercel.included ? 'Disk over ' + vercel.included + ' GB' : kept * vercel.volume,
  };
  const providers = [ec2, ...peers].map(row => {
    const compute = Math.round(row.hourlyUsd * 1e6) * runtime / 1e6;
    const extra = storage[row.name];
    return { ...row, compute, total: typeof extra === 'number' ? compute + extra : extra };
  });
  return { runtime, hourly, total, providers, cpuCost, ramCost, diskCost, volumeCost, floor };
}
