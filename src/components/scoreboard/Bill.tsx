import { useState } from 'react';
import { Field, Input, SegmentedControl } from '@tangle-network/ui/primitives';
import { PaintingStage, type PriceRow } from '@tangle-network/ui/story';
import { STANDARD_LABEL, estimatedCompute } from '../home/price';

export default function Bill({ rows, initial }: { rows: PriceRow[]; initial: number }) {
  const [count, setCount] = useState(String(initial));
  const [hours, setHours] = useState('1');
  const valid = Number.isSafeInteger(+count) && +count > 0;
  const quote = (rate: number) => valid ? estimatedCompute(rate, +hours * 60, +count) : '—';
  const [tangle, ...other] = rows;
  return <PaintingStage painting={{ src: '/images/company-switchyard.webp', focus: [60, 50], zoom: 1.12 }}
    blur={4} bleed="full" className="price-paint">
    <div className="wrap price-pair">
      <div className="price-copy">
        <h2 className="display" id="price-heading">What will your run cost?</h2>
        <p className="lead">One machine per agent with {STANDARD_LABEL}. Use your own model key or plan to pay Tangle just for compute.</p>
        <a className="mk-btn mk-ghost" data-track="score-pricing" href="/pricing/">See all pricing <span aria-hidden="true">→</span></a>
      </div>
      <div className="bill" data-theme="website">
        <div className="quote-inputs">
          <Field label="Agents" htmlFor="agent-count" size="lg" error={!valid && count ? 'Use a positive whole number.' : undefined}>
            <Input type="number" min={1} step={1} inputMode="numeric" value={count} onChange={e => setCount(e.currentTarget.value)} />
          </Field>
          <Field label="Hours per agent" htmlFor="machine-hours" size="lg">
            <SegmentedControl value={hours} onValueChange={setHours} fill
              options={['1', '8', '24'].map(value => ({ value, label: value }))} />
          </Field>
        </div>
        <div className="quote-total">
          <span><img src={tangle.logo} width={40} height={40} alt="" />{tangle.name}</span>
          <output htmlFor="agent-count machine-hours" aria-label="Estimated compute cost">{quote(tangle.hourlyUsd)}</output>
        </div>
        <ul aria-label="Compute on other providers">{other.map(row =>
          <li key={row.name}><img loading="lazy" src={row.logo} width={24} height={24} alt="" />
            {row.name}<span>{quote(row.hourlyUsd)}</span></li>)}
        </ul>
      </div>
    </div>
  </PaintingStage>;
}
