import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger, SegmentedControl } from '@tangle-network/ui/primitives';
import type { PriceRow } from '@tangle-network/ui/story';
import { STANDARD, type Rates } from '../home/price';

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const charge = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 3 });
const scenarios = ['1', '10', '50', '200'].map(value => ({ value, label: value }));
export default function Receipt({ rows, rates }: { rows: PriceRow[]; rates: Rates }) {
  const [count, setCount] = useState('200');
  const hours = Number(count) * 24;
  const ours = rows.find(row => row.ours)!;
  const parts = [
    { label: 'Shared CPU', hourly: STANDARD.cpu * rates.cpuCoreHourUsd },
    { label: 'Memory', hourly: STANDARD.memoryGB * rates.memoryGBHourUsd },
    { label: 'Disk', hourly: STANDARD.diskGB * rates.diskGBHourUsd },
  ];
  const minimum = rates.minChargeHourUsd - parts.reduce((sum, part) => sum + part.hourly, 0);
  if (minimum > 0) parts.push({ label: 'Minimum charge adjustment', hourly: minimum });
  const price = (row: PriceRow) => <div key={row.name} className={row.ours ? 'ours' : 'rival'}>
    <dt><img width="24" height="24" src={row.logo} alt="" loading="lazy" />{row.name}</dt>
    <dd>{dollars.format(row.hourlyUsd * hours)}</dd>
  </div>;
  return <div className="receipt" data-theme="website">
    <div className="receipt-choice">
      <span id="agents-per-day">Agents at once</span>
      <SegmentedControl aria-labelledby="agents-per-day" size="lg" options={scenarios} value={count} onValueChange={setCount} />
    </div>
    <p>24 hours each · {STANDARD.cpu} vCPU · {STANDARD.memoryGB} GiB RAM · {STANDARD.diskGB}&nbsp;GB disk</p>
    <div className="charges">
      <dl aria-live="polite">{price(ours)}</dl>
      <Collapsible>
        <CollapsibleTrigger className="line-items">
          {hours.toLocaleString('en-US')} sandbox hours <ChevronDown aria-hidden="true" size={18} />
        </CollapsibleTrigger>
        <CollapsibleContent>
          <dl className="parts">
            {parts.map(({ label, hourly }) => <div key={label}>
              <dt>{label}</dt><dd>{charge.format(hourly * hours)}</dd>
            </div>)}
          </dl>
        </CollapsibleContent>
      </Collapsible>
      <dl>{rows.filter(row => !row.ours).map(price)}</dl>
    </div>
    <p>Compute only. Bring your own key or plan, or pay separately for model calls through Router.</p>
    <a className="mk-btn mk-primary" href="/pricing/#estimate" data-cta="estimate-month" data-track="estimate-month">Estimate a month</a>
  </div>;
}
