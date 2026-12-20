// The homepage and /pricing use the same public CPU and memory rates.
import type { PriceRow } from '@tangle-network/ui/story';
import { STANDARD, sandboxRates, standardHour } from '../components/home/price';
import { machines, tanglePrice } from './compute-prices.mjs';

export async function priceDayRows(): Promise<PriceRow[]> {
  const ours = standardHour(await sandboxRates());
  const rivals = machines.find((m) => m.cpu === STANDARD.cpu && m.memory === STANDARD.memoryGB)?.sandboxes;
  if (!rivals) throw new Error('price-day: no matching sandbox prices for the standard machine');
  const cheaper = rivals.filter((r) => r.hourlyUsd <= ours);
  if (cheaper.length) throw new Error(`price-day: ${cheaper.map((r) => r.name).join(', ')} no longer cost more than Tangle; take them off or say so`);
  return [tanglePrice(ours), ...rivals];
}
