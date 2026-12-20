import { useState } from 'react';
import { Field, Input, SegmentedControl } from '@tangle-network/ui/primitives';
import { PaintingStage, type PriceRow } from '@tangle-network/ui/story';
import { STANDARD_LABEL } from '../home/price';
import { DAYS, estimate, money } from '../pricing/estimate.mjs';

const number = new Intl.NumberFormat('en-US');

export default function Bill({ rows }: { rows: PriceRow[] }) {
  const [tangle, ...other] = rows;
  const [count, setCount] = useState('200');
  const [hours, setHours] = useState('24');
  const valid = Number.isSafeInteger(+count) && +count > 0;
  const bill = valid ? estimate({ agents: +count, hours: +hours, hourly: tangle.hourlyUsd }) : null;
  return <PaintingStage painting={{ src: '/images/company-switchyard.webp', focus: [60, 50], zoom: 1.12 }}
    blur={4} bleed="full" className="price-paint">
    <div className="wrap price-pair">
      <div className="price-copy">
        <h2 className="display" id="price-heading">What will your agents cost?</h2>
        <p className="lead">Each agent gets a machine with {STANDARD_LABEL}. Model calls cost extra through Tangle Router. You can also use your own key or subscription.</p>
        <a className="mk-btn mk-ghost" data-track="score-pricing" href="/pricing/">See all pricing <span aria-hidden="true">→</span></a>
      </div>
      <div className="bill" data-theme="website">
        <div className="quote-inputs">
          <Field label="Agents at once" htmlFor="agent-count" size="lg" error={!valid ? 'Use a positive whole number.' : undefined}>
            <Input type="number" min={1} step={1} inputMode="numeric" value={count} onChange={e => setCount(e.currentTarget.value)} />
          </Field>
          <Field label="Hours a day per agent" htmlFor="machine-hours" size="lg">
            <SegmentedControl value={hours} onValueChange={setHours} fill
              options={['1', '8', '24'].map(value => ({ value, label: value }))} />
          </Field>
        </div>
        <div className="quote-total">
          <span><img src={tangle.logo} width={40} height={40} alt="" />{tangle.name}</span>
          <output htmlFor="agent-count machine-hours" aria-label="Estimated monthly cost">{bill ? money(bill.month) : '—'}</output>
          <span className="bill-caption">{DAYS} days of compute{bill && ' on ' + bill.plan.name}</span>
        </div>
        {bill && <dl>
          <div><dt>Machine hours</dt><dd>{number.format(bill.machineHours)}</dd></div>
          <div><dt>Compute per day</dt><dd>{money(bill.usage / DAYS)}</dd></div>
          <div><dt>Compute per month</dt><dd>{money(bill.usage)}</dd></div>
          {bill.plan.fee > 0 && <>
            <div><dt>{bill.plan.name} plan</dt><dd>{money(bill.plan.fee)}</dd></div>
            <div><dt>Included credit</dt><dd>−{money(bill.credit)}</dd></div>
          </>}
        </dl>}
        <h3>Monthly compute elsewhere</h3>
        <ul>{other.map(row =>
          <li key={row.name}><img loading="lazy" src={row.logo} width={24} height={24} alt="" />
            {row.name}<span>{bill ? money(row.hourlyUsd * bill.machineHours) : '—'}</span></li>)}
        </ul>
      </div>
    </div>
  </PaintingStage>;
}
