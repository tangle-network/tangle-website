import { receipt } from '../components/pricing/estimate.mjs';
import { shapes, workload } from './sandbox-sizes.mjs';

export type ReceiptMeter = Parameters<typeof receipt>[0];
export type Workload = { sandboxes: number; hours: number; size: number; disk: number; volume: number };

export function bill(rates: ReceiptMeter, job: Workload) {
  const { sandboxes, hours, size, disk, volume } = job;
  return receipt(rates, { ...shapes[size], diskGB: disk, volumeGB: volume }, false, sandboxes, hours);
}

// Fit as many always-on sandboxes as possible into the example budget. The
// second example keeps the same CPU and RAM but allows more space for files.
export function homeJobs(rates: ReceiptMeter) {
  const { budget, machine, hours, sandboxes } = workload;
  const size = shapes.findIndex(shape => shape.name === machine.name);
  const job = { size, hours, sandboxes: 1, disk: machine.diskGB, volume: machine.volumeGB };
  const count = Math.floor(budget / bill(rates, job).usage);
  return [
    { ...job, sandboxes: count },
    { ...job, sandboxes, disk: shapes.at(-1)!.diskGB },
  ];
}
