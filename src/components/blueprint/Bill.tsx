import { useState } from 'react';
import { Field, SegmentedControl } from '@tangle-network/ui/primitives';
import { PaintingStage, type PriceRow } from '@tangle-network/ui/story';
import { STANDARD, rateCents } from '../home/price';

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const machines = ['1', '10', '50', '200'].map(value => ({ label: value, value }));
const periods = [
  { value: '1', label: 'Hour' },
  { value: '24', label: 'Day' },
  { value: '720', label: '30 days' },
];

export default function Bill({ rows }: { rows: PriceRow[] }) {
  const [agents, count] = useState('10');
  const [hours, duration] = useState('24');
  const ours = rows.find(r => r.ours)!;
  const total = (row: PriceRow) => usd.format(row.hourlyUsd * Number(agents) * Number(hours));
  return <section className="wrap bp-bill" id="why" data-cta-placement="why" aria-labelledby="bill-title">
    <PaintingStage painting={{ src: '/images/company-switchyard.webp', focus: [30, 65], zoom: 1.15 }} blur={3}>
      <div className="bp-meter">
        <h2 className="display" id="bill-title">What will a run cost?</h2>
        <div className="bp-controls" data-theme="dark">
          <Field label="Agents at once" htmlFor="bill-agents" size="lg">
            <SegmentedControl value={agents} onValueChange={count} options={machines} fill />
          </Field>
          <Field label="Time per agent" htmlFor="bill-time" size="lg">
            <SegmentedControl value={hours} onValueChange={duration} options={periods} fill />
          </Field>
        </div>
        <p>{STANDARD.cpu} vCPU and {STANDARD.memoryGB} GiB per agent. Compute only, before credits and model charges.</p>
      </div>
      <div className="bp-receipt" data-theme="light">
        <div className="bp-charge">
          <strong><img src={ours.logo} width="32" height="32" alt="" />{ours.name}</strong>
          <output aria-live="polite">{total(ours)}</output>
          <span>{agents} {agents === '1' ? 'agent' : 'agents'} × {hours} {hours === '1' ? 'hour' : 'hours'}</span>
          <span>{rateCents(ours.hourlyUsd)} per agent per hour</span>
        </div>
        <ul>
          {rows.filter(row => !row.ours).map(row => <li key={row.name}>
            <img src={row.logo} width="22" height="22" alt="" /><span>{row.name}</span><b>{total(row)}</b>
          </li>)}
        </ul>
        <a href="/pricing/#compare" data-cta="compare-prices">See how we calculate prices <span aria-hidden="true">→</span></a>
      </div>
    </PaintingStage>
  </section>;
}
