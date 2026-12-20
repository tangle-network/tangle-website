import { useState } from 'react';
import { SegmentedControl } from '@tangle-network/ui/primitives';
import type { PriceRow } from '@tangle-network/ui/story';
import { STANDARD } from '../home/price';

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const scenarios = ['1', '10', '50', '200'].map(value => ({ value, label: value }));
export default function Receipt({ rows }: { rows: PriceRow[] }) {
  const [count, setCount] = useState('200');
  const day = (row: PriceRow) => dollars.format(row.hourlyUsd * 24 * Number(count));
  return <div className="receipt" data-theme="website">
    <div className="receipt-choice">
      <span id="agents-per-day">Agents at once</span>
      <SegmentedControl aria-labelledby="agents-per-day" size="lg" options={scenarios} value={count} onValueChange={setCount} />
    </div>
    <p>24 hours each · {STANDARD.cpu} vCPU · {STANDARD.memoryGB} GiB RAM · {STANDARD.diskGB}&nbsp;GB disk</p>
    <dl aria-live="polite">
      {rows.map(row => <div key={row.name} className={row.ours ? 'ours' : 'rival'}>
        <dt><img width="24" height="24" src={row.logo} alt="" loading="lazy" />{row.name}</dt>
        <dd>{day(row)}</dd>
      </div>)}
    </dl>
    <p>Compute only. Bring your own key or plan, or pay separately for model calls through Router.</p>
    <a className="mk-btn mk-primary" href="/pricing/#estimate" data-cta="estimate-month" data-track="estimate-month">Estimate a month</a>
  </div>;
}
