// The homepage and /pricing share the same machines and hourly prices.
import type { PriceRow } from '@tangle-network/ui/story';
import compare from './compare.json';
import { STANDARD, sandboxRates, standardHour } from '../components/home/price';
import { machines, tanglePrice } from './compute-prices.mjs';

export type CloudRate = PriceRow & { href: string; instance?: string };

export async function priceDayRows(): Promise<CloudRate[]> {
  const ours = standardHour(await sandboxRates());
  const machine = machines.find(m => m.cpu === STANDARD.cpu && m.memory === STANDARD.memoryGB);
  if (!machine) throw new Error('No cloud prices for the standard sandbox');
  const others = machine.sandboxes.map(row => {
    const provider = compare.rivals.find(r => r.name === row.name);
    if (!provider) throw new Error('Missing comparison for ' + row.name);
    return { ...row, href: '/compare/' + provider.slug + '/' };
  });
  const rivals = [...others, { ...machine.ec2, href: '/pricing/#compare' }];
  return [
    { ...tanglePrice(ours), href: '#pricing' },
    ...rivals.sort((a, b) => a.hourlyUsd - b.hourlyUsd),
  ];
}
