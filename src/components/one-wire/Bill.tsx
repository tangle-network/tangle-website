import { useState } from 'react';
import { Plus, Minus } from 'lucide-react';
import { Button, SegmentedControl } from '@tangle-network/ui/primitives';
import type { PriceRow } from '@tangle-network/ui/story';
import { STANDARD } from '../home/price';

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

export default function Bill({rows}: {rows: PriceRow[]}) {
  const [agents, setAgents] = useState(1);
  const [hours, setHours] = useState('24');
  const total = (row: PriceRow) => dollars.format(agents * Number(hours) * row.hourlyUsd);
  const [ours, ...rivals] = rows;
  return <div className="ow-meter" id="price-day" data-plug="price">
    <div className="ow-bill-body" data-theme="website">
      <div className="ow-dials">
        <div>
          <div className="ow-dial-label">Agents at once</div>
          <div className="ow-stepper">
            <Button size="icon" variant="outline" aria-label="Remove an agent" disabled={agents <= 1} onClick={() => setAgents(agents - 1)}><Minus /></Button>
            <output>{agents}</output>
            <Button size="icon" variant="outline" aria-label="Add an agent" onClick={() => setAgents(agents + 1)}><Plus /></Button>
          </div>
        </div>
        <div>
          <div className="ow-dial-label" id="hours-label">Hours per agent</div>
          <SegmentedControl aria-labelledby="hours-label" value={hours} onValueChange={setHours}
            options={['1', '4', '8', '24'].map(value => ({value, label:value}))} />
        </div>
        <div className="ow-spec">{STANDARD.cpu} vCPU · {STANDARD.memoryGB} GiB memory · {STANDARD.diskGB} GB disk</div>
      </div>
      <div className="ow-receipt">
        <div className="ow-total">
          <strong><img src={ours.logo} width="28" height="28" alt="" />{ours.name}</strong>
          <output aria-live="polite">{total(ours)}</output>
        </div>
        <dl>{rivals.map(row => <div key={row.name}>
          <dt><img src={row.logo} width="24" height="24" alt="" />{row.name}</dt>
          <dd>{total(row)}</dd>
        </div>)}</dl>
      </div>
    </div>
  </div>;
}
