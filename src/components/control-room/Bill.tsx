import { useState } from 'react';
import { Field, Input } from '@tangle-network/ui/primitives';
import type { PriceRow } from '@tangle-network/ui/story';
import { STANDARD, standardHour, hourExact, type Rates } from '../home/price';
import { estimate, money, DAYS } from '../pricing/estimate.mjs';

export default function Bill({ rates, rows }: { rates: Rates; rows: PriceRow[] }) {
  const [agents, setAgents] = useState('200');
  const [hours, setHours] = useState('24');
  const hourly = standardHour(rates);
  const count = Number(agents);
  const day = Number(hours);
  const enough = Number.isSafeInteger(count) && count >= 1;
  const valid = day > 0 && day <= 24;
  const bill = enough && valid ? estimate({ agents: count, hours: day, hourly }) : null;
  return <div className="cr-cost">
    <div className="cr-estimate">
      <h2 id="bill-title" className="display">One bill for the fleet.</h2>
      <p className="lead">Each agent gets {STANDARD.cpu} vCPU, {STANDARD.memoryGB} GB of memory and {STANDARD.diskGB} GB of disk. Pay for the seconds each sandbox runs.</p>
      <div className="cr-fields">
        <Field label="Agents at once" htmlFor="cr-count" error={enough ? undefined : 'Enter a positive whole number.'}>
          <Input id="cr-count" type="number" inputMode="numeric" min="1" step="1" value={agents}
            aria-invalid={!enough} onChange={e => setAgents(e.target.value)} />
        </Field>
        <Field label="Hours a day each" htmlFor="cr-hours" error={valid ? undefined : 'Use more than 0 and up to 24.'}>
          <Input id="cr-hours" type="number" inputMode="decimal" min="0" max="24" step="any" value={hours}
            aria-invalid={!valid} onChange={e => setHours(e.target.value)} />
        </Field>
      </div>
      <div className="cr-rivals">
        <h3>Compute for {DAYS} days</h3>
        {rows.map(row => <div key={row.name}>
          <img width="22" height="22" src={row.logo} alt="" />
          {row.name}
          <span>{bill ? money(row.hourlyUsd * bill.machineHours) : '—'}</span>
        </div>)}
      </div>
    </div>
    <div className="cr-receipt" data-theme="website">
      <div className="cr-logo">
        <img width="36" height="36" src="/images/providers/price/tangle-knot.svg" alt="" />
        Tangle
      </div>
      <div className="cr-amount" aria-live="polite" aria-atomic="true">
        <strong>{bill ? money(bill.month) : '—'}</strong>
        <span>{bill ? DAYS + ' days on ' + bill.plan.name : 'Enter your agents and hours'}</span>
      </div>
      <dl>
        <div><dt>Sandbox hours</dt><dd>{bill ? bill.machineHours.toLocaleString('en-US') : '—'}</dd></div>
        <div><dt>Hourly rate</dt><dd>{hourExact(hourly)}</dd></div>
        <div><dt>Compute</dt><dd>{bill ? money(bill.usage) : '—'}</dd></div>
        <div><dt>Monthly fee</dt><dd>{bill ? money(bill.plan.fee) : '—'}</dd></div>
        <div><dt>Included credit</dt><dd>{bill ? (bill.credit ? '−' : '') + money(bill.credit) : '—'}</dd></div>
      </dl>
      <p>Use your own key or subscription for model calls. Tangle Router usage is extra.</p>
      <a href="/pricing/" className="mk-btn mk-primary" data-track="bill-pricing" data-cta="bill-pricing">See pricing →</a>
    </div>
  </div>;
}
