import { useState } from 'react';
import { Field, Input, SegmentedControl } from '@tangle-network/ui/primitives';
import type { PriceRow } from '@tangle-network/ui/story';
import { STANDARD } from '../home/price';
import { money } from '../pricing/estimate.mjs';

const quantity = new Intl.NumberFormat('en-US');

export default function Bill({ rows }: { rows: PriceRow[] }) {
  const [unit, setUnit] = useState('day');
  const [agents, setAgents] = useState('200');
  const hours = Number(agents) * (unit === 'day' ? 24 : 1);
  const valid = Number.isInteger(Number(agents)) && hours > 0 && Number.isSafeInteger(hours);
  const estimate = (rate: number) => {
    if (!valid) return '—';
    const cost = rate * hours;
    return cost < 1 ? `$${cost.toFixed(4)}` : money(cost);
  };
  const [ours, ...others] = rows;
  const total = estimate(ours.hourlyUsd);
  return <div id="price-day" className="wb-bill">
    <div className="wb-bill-copy" data-cta-placement="machine-cost">
      <h2 id="cost-title" className="display">Leave your agents running.</h2>
      <p>Give each agent a sandbox with {STANDARD.cpu} vCPU and {STANDARD.memoryGB} GB of memory.
        The estimate covers machine time. Plan fees, credits and model calls are separate.</p>
      <a href="/pricing/#estimate" className="mk-btn mk-ghost" data-cta="see-pricing">Estimate your month</a>
    </div>
    <div className="wb-receipt" data-theme="website">
      <div className="wb-bill-bar">
        <Field label="Agents" htmlFor="wb-agents" size="lg" error={valid ? undefined : 'Enter a positive whole number.'}>
          <Input type="number" inputMode="numeric" min={1} step={1} value={agents} onChange={e => setAgents(e.target.value)} />
        </Field>
        <Field label="Time per agent" htmlFor="wb-time" size="lg">
          <SegmentedControl fill value={unit} onValueChange={setUnit}
            options={[{ label: '1 hour', value: 'hour' }, { label: '24 hours', value: 'day' }]} />
        </Field>
      </div>
      <div className="wb-hours"><span>Machine hours</span><span>{valid ? quantity.format(hours) : '—'}</span></div>
      <div className="wb-total" aria-live="polite" aria-atomic="true" data-long={total.length > 8}>
        <img src={ours.logo} alt="" width="38" height="38" />{ours.name}<b>{total}</b>
      </div>
      <dl>{others.map(row => <div key={row.name}>
        <dt><img src={row.logo} alt="" width="24" height="24" />{row.name}</dt>
        <dd>{estimate(row.hourlyUsd)}</dd>
      </div>)}</dl>
    </div>
  </div>;
}
