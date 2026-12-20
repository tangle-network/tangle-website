import { comparisonPrices, diskCrossover } from '../../data/compute-prices.mjs';
import { hundredths } from '../../data/price-lines.mjs';
import { money, type receipt } from './estimate.mjs';

type Bill = ReturnType<typeof receipt>;

export function compareEC2(bill: Bill | null, maxDisk: number, rows: ReturnType<typeof comparisonPrices>) {
  if (!bill) return 'Complete the estimate to compare disk costs.';
  const [own, aws] = rows;
  if (aws.total == null || own.total == null) return 'No matching EC2 size.';
  const delta = hundredths(aws.total) - hundredths(own.total);
  const threshold = diskCrossover(bill, aws);
  if (delta < 0) return `EC2 costs ${money(-delta / 100)} less this month.`;
  if (delta === 0) return 'EC2 and Tangle cost the same at this size.';
  if (threshold && threshold > bill.machine.diskGB && threshold <= maxDisk) {
    return `EC2 costs less at ${threshold} GiB of disk or more.`;
  }
  return `Tangle costs ${money(delta / 100)} less than EC2.`;
}
