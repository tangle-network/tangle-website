// The day's price of one machine (2 vCPU, 4 GB of memory) on each provider people compare us with, for the PriceDay on
// the home page. Rival rates were read from each provider's public price page on 18 Dec 2026 and are unrounded: the
// sheet with each source, its plan and how it was worked out is the story-components prices.json kept with the 18 Dec
// review. Only providers dearer than us are listed, and only those with a logo here, so every row is drawn by its mark.
// Our own rate is the one Sandbox serves (sandboxRates), read at build time; the build fails if a rival listed here
// ever costs less than us.
import type { PriceRow } from '@tangle-network/ui/story';
import compare from './compare.json';
import { sandboxRates, standardHour } from '../components/home/price';

export type CloudRate = PriceRow & { href: string };

const RIVALS: PriceRow[] = [
  // https://northflank.com/pricing
  { name: 'Northflank', logo: '/images/providers/price/northflank.png', hourlyUsd: 0.06667 },
  // https://e2b.dev/pricing
  { name: 'E2B', logo: '/images/providers/price/e2b.svg', hourlyUsd: 0.1656 },
  // https://www.daytona.io/pricing
  { name: 'Daytona', logo: '/images/providers/price/daytona.png', hourlyUsd: 0.1656 },
  // https://modal.com/pricing
  { name: 'Modal', logo: '/images/providers/price/modal.svg', hourlyUsd: 0.23796 },
  // https://vercel.com/docs/vercel-sandbox/pricing
  { name: 'Vercel Sandbox', logo: '/images/providers/price/vercel.svg', hourlyUsd: 0.3408 },
];

export async function priceDayRows(): Promise<CloudRate[]> {
  const ours = standardHour(await sandboxRates());
  const cheaper = RIVALS.filter((r) => r.hourlyUsd <= ours);
  if (cheaper.length) throw new Error(`price-day: ${cheaper.map((r) => r.name).join(', ')} no longer cost more than Tangle; take them off or say so`);
  const others = RIVALS.map(row => {
    const provider = compare.rivals.find(r => r.name === row.name);
    if (!provider) throw new Error('Missing comparison for ' + row.name);
    return { ...row, href: '/compare/' + provider.slug + '/' };
  });
  return [
    { name: 'Tangle', href: '#pricing', logo: '/images/providers/price/tangle-knot.svg', hourlyUsd: ours, ours: true },
    ...others,
  ];
}
