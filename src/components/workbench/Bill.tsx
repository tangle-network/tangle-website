import { useState } from 'react';
import { SegmentedControl } from '@tangle-network/ui/primitives';
import type { PriceRow } from '@tangle-network/ui/story';
import { STANDARD } from '../home/price';

export default function Bill({ rows }: { rows: PriceRow[] }) {
  const [unit, setUnit] = useState('day');
  const estimate = (value: number) => unit === 'day' ? `$${(24 * value).toFixed(2)}` : `$${value.toFixed(4)}`;
  const [ours, ...others] = rows;
  return <div id="price-day" className="wb-bill">
    <div className="wb-bill-copy" data-cta-placement="machine-cost">
      <h2 id="cost-title" className="display">Leave your agents running.</h2>
      <p>Set a budget for each machine or share one across agents. Model calls are billed separately.</p>
      <a href="/pricing/#estimate" className="mk-btn mk-ghost" data-cta="see-pricing">Estimate your month</a>
    </div>
    <div className="wb-receipt" data-theme="website">
      <div className="wb-bill-bar">
        <span>{STANDARD.cpu} vCPU · {STANDARD.memoryGB} GB RAM</span>
        <SegmentedControl aria-label="Machine time" value={unit} onValueChange={setUnit}
          options={[{ label: '1 hour', value: 'hour' }, { label: '24 hours', value: 'day' }]} />
      </div>
      <div className="wb-total" aria-live="polite"><img src={ours.logo} alt="" width="38" height="38" />
        {ours.name}<b>{estimate(ours.hourlyUsd)}</b></div>
      <dl>{others.map(row => <div key={row.name}>
        <dt><img src={row.logo} alt="" width="24" height="24" />{row.name}</dt>
        <dd>{estimate(row.hourlyUsd)}</dd>
      </div>)}</dl>
    </div>
  </div>;
}
