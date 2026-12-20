import { useState } from 'react';
import { SegmentedControl } from '@tangle-network/ui/primitives';
import { PaintingStage, type PriceRow } from '@tangle-network/ui/story';

export default function Invoice({ rows }: { rows: PriceRow[] }) {
  const [hours, setHours] = useState('24');
  const [agents, setAgents] = useState('200');
  const usage = Number(agents) * Number(hours);
  const price = (rate: number) => (rate * usage).toLocaleString('en-US', {
    style: 'currency', currency: 'USD', maximumFractionDigits: usage === 1 ? 4 : 2,
  });
  return (
    <PaintingStage painting={{ src: '/images/company-switchyard.webp', focus: [12, 82], zoom: 1.6 }}>
      <div className="al-receipt" data-theme="dark">
        <div className="al-count">
          <SegmentedControl aria-label="Agents at once" value={agents} onValueChange={setAgents}
            options={[{ value: '1', label: '1 agent' }, { value: '200', label: '200 agents' }]} />
          <SegmentedControl aria-label="Machine runtime" value={hours} onValueChange={setHours}
          options={[{ value: '1', label: 'Hour' }, { value: '24', label: 'Day' }, { value: '168', label: 'Week' }]} />
        </div>
        <small>{agents} × {hours} {hours === '1' ? 'hour' : 'hours'} of compute</small>
        <dl aria-live="polite">
          {rows.map(row => (
            <div key={row.name} className={row.ours ? 'al-ours' : ''}>
              <dt><img src={row.logo} alt="" width="24" height="24" />{row.name}</dt>
              <dd>{price(row.hourlyUsd)}</dd>
            </div>
          ))}
        </dl>
        <small>Model calls billed separately</small>
      </div>
    </PaintingStage>
  );
}
