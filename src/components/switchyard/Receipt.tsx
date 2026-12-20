import { useState } from 'react';
import { Input, SegmentedControl } from '@tangle-network/ui/primitives';
import { DAYS } from '../pricing/estimate.mjs';
import type { PriceRow } from '@tangle-network/ui/story';

const periods = [
  {value: '1', label: 'Hour'},
  {value: '24', label: 'Day'},
  {value: String(24 * DAYS), label: 'Month'},
];

export default function Receipt({rows}: {rows: PriceRow[]}) {
  const [hours, setHours] = useState('24');
  const [count, setCount] = useState('1');
  const number = Number(count);
  const valid = Number.isSafeInteger(number) && number >= 1;
  const total = (price: number) => {
    if (!valid) return '—';
    const amount = number * Number(hours) * price;
    return amount.toLocaleString('en-US', {style:'currency', currency:'USD', minimumFractionDigits: amount < 1 ? 4 : 2});
  };
  return <div className="slip receipt" data-theme="website">
    <div className="order">
      <label>Sandboxes<Input type="number" min={1} step={1} value={count} onChange={event => setCount(event.target.value)} /></label>
      <SegmentedControl value={hours} onValueChange={setHours} options={periods} aria-label="Run time"/>
    </div>
    <div className="hours" role="status">{valid
      ? <>{number.toLocaleString('en-US')} × {hours} {hours === '1' ? 'hour' : 'hours'} · {(number * Number(hours)).toLocaleString('en-US')} machine hours</>
      : 'Enter a whole number of sandboxes.'}</div>
    <dl aria-live="polite">
      {rows.map(row => <div className={row.ours ? 'ours' : ''} key={row.name}>
        <dt><img src={row.logo} width="23" height="23" alt=""/>{row.name}</dt>
        <dd>{total(row.hourlyUsd)}</dd>
      </div>)}
    </dl>
    <div className="sum-foot">
      <span>Compute only. Models billed separately.</span>
      <a href="/pricing/#compare">Compare rates →</a>
    </div>
  </div>;
}

