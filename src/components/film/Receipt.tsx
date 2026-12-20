import { useState } from 'react';
import { SegmentedControl } from '@tangle-network/ui/primitives';
import type { PriceRow } from '@tangle-network/ui/story';
import { STANDARD } from '../home/price';

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const scenarios = ['1', '10', '50', '200'].map(value => ({ value, label: value }));
export default function Receipt({ rows }: { rows: PriceRow[] }) {
  const [count, setCount] = useState('1');
  const day = (row: PriceRow) => dollars.format(row.hourlyUsd * 24 * Number(count));
  return <div className="receipt" data-theme="website">
    <div className="receipt-choice">
      <span id="agents-per-day">Agents at once</span>
      <SegmentedControl aria-labelledby="agents-per-day" size="lg" options={scenarios} value={count} onValueChange={setCount} />
    </div>
    <p>{STANDARD.cpu} vCPU and {STANDARD.memoryGB} GiB per agent for 24 hours</p>
    <dl aria-live="polite">
      {rows.map(row => <div key={row.name} className={row.ours ? 'ours' : 'rival'}>
        <dt><img width="24" height="24" src={row.logo} alt="" loading="lazy" />{row.name}</dt>
        <dd>{day(row)}</dd>
      </div>)}
    </dl>
    <p>Compute only. Model calls on your own plan cost nothing extra on Tangle.</p>
    <a className="mk-btn mk-primary" href="/pricing/" data-cta="estimate-month" data-track="estimate-month">Estimate a month</a>
  </div>;
}
