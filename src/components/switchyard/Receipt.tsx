import { useState } from 'react';
import { Input, SegmentedControl } from '@tangle-network/ui/primitives';
import type { PriceRow } from '@tangle-network/ui/story';
import { rateCents } from '../home/price';
import { DAYS, estimate } from '../pricing/estimate.mjs';

const periods = [
  {value: '1', label: 'Day'},
  {value: String(DAYS), label: DAYS + ' days'},
];

export default function Receipt({rows}: {rows: PriceRow[]}) {
  const [days, setDays] = useState('1');
  const [hours, setHours] = useState('24');
  const [count, setCount] = useState('200');
  const number = Number(count);
  const daily = Number(hours);
  const quantity = number * daily * Number(days);
  const issue = !Number.isSafeInteger(number) || number < 1
    ? 'Enter a whole number of sandboxes.'
    : daily <= 0 || daily > 24 ? 'Each sandbox can run up to 24 hours a day.' : undefined;
  const rate = rows.find(row => row.ours)!.hourlyUsd;
  const bill = !issue && estimate({agents: number, hours: daily, hourly: rate});
  const total = (price: number) => {
    if (issue) return '—';
    const amount = quantity * price;
    if (amount > 0 && amount < .0001) return '< $0.0001';
    return amount.toLocaleString('en-US', {style: 'currency', currency: 'USD', minimumFractionDigits: amount < 1 ? 4 : 2});
  };
  return <div className="slip receipt" data-theme="website">
    <div className="order">
      <label>Sandboxes<Input type="number" min={1} step={1} value={count} onChange={event => setCount(event.target.value)} /></label>
      <label>Hours a day<Input type="number" min={0} max={24} step="any" value={hours} onChange={event => setHours(event.target.value)} /></label>
    </div>
    <SegmentedControl value={days} onValueChange={setDays} options={periods} aria-label="Run time" fill/>
    <div className="hours" role="status">{issue ??
      <>
        <span>{quantity.toLocaleString('en-US')} machine {quantity === 1 ? 'hour' : 'hours'}</span>
        <span title={'$' + rate + ' per hour'}>{rateCents(rate)} per hour</span>
      </>}
    </div>
    <dl aria-live="polite">
      {rows.map(row => <div className={row.ours ? 'ours' : ''} key={row.name}>
        <dt><img src={row.logo} width="23" height="23" alt=""/>{row.name}</dt>
        <dd>{total(row.hourlyUsd)}</dd>
      </div>)}
    </dl>
    <div className="sum-foot">
      <span>Compute only, before plan credits. Model calls cost extra unless you use your own key.</span>
      <a href="/pricing/#compare">Compare rates →</a>
    </div>
    {bill && bill.plan.fee > 0 && <a className="needed-plan" href="#pricing">
      Run {number.toLocaleString('en-US')} at once with {bill.plan.name} →
    </a>}
  </div>;
}
