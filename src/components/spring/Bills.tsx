import { useState } from 'react';
import { PaintingStage, type PriceRow } from '@tangle-network/ui/story';
import { SegmentedControl } from '@tangle-network/ui/primitives';
import { STANDARD } from '../home/price';

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

export default function Bills({ rows }: { rows: PriceRow[] }) {
  const [quantity, setQuantity] = useState('1');
  const [hours, setHours] = useState('24');
  const [ours, ...others] = rows;
  const total = (row: PriceRow) => dollars.format(row.hourlyUsd * Number(quantity) * Number(hours));

  return <PaintingStage painting={{ src: '/images/company-switchyard.webp', focus: [68, 45], zoom: 1.18 }}>
    <div className="sp-bill" data-theme="website">
      <div className="sp-receipt">
        <h3><img src={ours.logo} alt="" />{ours.name} compute</h3>
        <output aria-live="polite" aria-label="Tangle compute cost">{total(ours)}</output>
        <p>{STANDARD.cpu} vCPU and {STANDARD.memoryGB} GB per sandbox.<br />Model calls are separate.</p>
        <div className="sp-controls">
          <span>Agents</span>
          <SegmentedControl aria-label="Agents" value={quantity} onValueChange={setQuantity} options={
            ['1', '10', '200'].map(value => ({ value, label: <>{value}<span className="sr-only">{value === '1' ? ' agent' : ' agents'}</span></> }))
          } />
          <span>Per</span>
          <SegmentedControl aria-label="Run length" value={hours} onValueChange={setHours} options={
            [{ value: '1', label: 'Hour' }, { value: '24', label: 'Day' }]
          } />
        </div>
      </div>
      <dl>{others.map(row => <div key={row.name}>
        <dt><img src={row.logo} alt="" loading="lazy" />{row.name}</dt>
        <dd>{total(row)}</dd>
      </div>)}</dl>
    </div>
  </PaintingStage>;
}
