import { useState } from 'react';
import { Input, SegmentedControl } from '@tangle-network/ui/primitives';
import type { PriceRow } from '@tangle-network/ui/story';

const periods = [
  {value: '1', label: 'Hour'},
  {value: '24', label: 'Day'},
  {value: '168', label: 'Week'},
];

export default function Receipt({rows}: {rows: PriceRow[]}) {
  const [hours, setHours] = useState('24');
  const [count, setCount] = useState('1');
  const total = (price: number) => {
    const number = Number(count);
    if (!Number.isSafeInteger(number) || number < 1) return '—';
    const amount = number * Number(hours) * price;
    return amount.toLocaleString('en-US', {style:'currency', currency:'USD', minimumFractionDigits: amount < 1 ? 4 : 2});
  };
  return <div className="slip receipt" data-theme="website">
    <div className="order">
      <label>Sandboxes<Input type="number" min={1} step={1} value={count} onChange={event => setCount(event.target.value)} /></label>
      <SegmentedControl value={hours} onValueChange={setHours} options={periods} aria-label="Run time"/>
    </div>
    <dl aria-live="polite">
      {rows.map(row => <div className={row.ours ? 'ours' : ''} key={row.name}>
        <dt><img src={row.logo} width="23" height="23" alt=""/>{row.name}</dt>
        <dd>{total(row.hourlyUsd)}</dd>
      </div>)}
    </dl>
    <div className="sum-foot">
      <span>Compute only</span>
      <a href="/pricing/#compare">Compare rates →</a>
    </div>
  </div>;
}

