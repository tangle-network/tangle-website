import { useState } from 'react';
import { Plus, Minus, ChevronDown } from 'lucide-react';
import { Button, Input, SegmentedControl } from '@tangle-network/ui/primitives';
import type { PriceRow } from '@tangle-network/ui/story';
import { STANDARD, type Rates } from '../home/price';

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const quantity = new Intl.NumberFormat('en-US');

const subcent = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 4 });

export default function Bill({ rows, rates }: { rows: PriceRow[]; rates: Rates }) {
  const [input, setInput] = useState('1');
  const [hours, setHours] = useState('24');
  const [days, setDays] = useState('1');
  const agents = Number(input);
  const valid = Number.isSafeInteger(agents) && agents > 0;
  const totalHours = agents * Number(hours) * Number(days);
  const total = (row: PriceRow) => valid ? dollars.format(totalHours * row.hourlyUsd) : '—';
  const [ours, ...rivals] = rows;
  const cpu = STANDARD.cpu * rates.cpuCoreHourUsd;
  const memory = STANDARD.memoryGB * rates.memoryGBHourUsd;
  const disk = STANDARD.diskGB * rates.diskGBHourUsd;
  const minimum = rates.minChargeHourUsd - cpu - memory - disk;
  // Keep sub-cent precision when rounding each item separately would change the total.
  const cents = (rate: number) => Math.round(totalHours * rate * 100);
  const parts = cents(cpu) + cents(memory) + cents(disk) + cents(Math.max(0, minimum));
  const charge = parts === cents(ours.hourlyUsd) ? dollars : subcent;
  const line = (rate: number) => valid ? charge.format(totalHours * rate) : '—';
  return <div className="ow-meter" id="price-day" data-plug="price">
    <div className="ow-bill-body" data-theme="website">
      <div className="ow-dials">
        <div>
          <label className="ow-dial-label" htmlFor="agent-count">Agents at once</label>
          <div className="ow-stepper">
            <Button size="icon-lg" variant="outline" aria-label="Remove an agent" disabled={!valid || agents <= 1}
              onClick={() => setInput(String(agents - 1))}><Minus /></Button>
            <Input id="agent-count" type="number" inputMode="numeric" min={1} step={1} size="lg"
              value={input} onChange={e => setInput(e.target.value)} onFocus={e => e.currentTarget.select()}
              aria-invalid={!valid} aria-describedby={!valid ? 'count-hint' : undefined} />
            <Button size="icon-lg" variant="outline" aria-label="Add an agent"
              onClick={() => setInput(String(valid ? agents + 1 : 1))}><Plus /></Button>
          </div>
          {!valid && <p id="count-hint" role="alert">Enter a whole number of agents, starting at one.</p>}
        </div>
        <div>
          <div className="ow-dial-label" id="hours-label">Hours a day</div>
          <SegmentedControl aria-labelledby="hours-label" value={hours} onValueChange={setHours} fill
            options={['1', '4', '8', '24'].map(value => ({value, label:value}))} />
        </div>
        <div>
          <div className="ow-dial-label" id="days-label">Bill for</div>
          <SegmentedControl aria-labelledby="days-label" value={days} onValueChange={setDays} fill
            options={[{ value:'1', label:'1 day' }, { value:'30', label:'30 days' }]} />
        </div>
        <p className="ow-spec">{STANDARD.cpu} vCPU and {STANDARD.memoryGB} GiB of memory per agent on every provider.</p>
      </div>
      <div className="ow-receipt">
        <div className="ow-total">
          <strong><img src={ours.logo} width="28" height="28" alt="" />{ours.name}</strong>
          <output htmlFor="agent-count" aria-label="Tangle compute cost">{total(ours)}</output>
          <p className="ow-spec">{valid ? quantity.format(totalHours) : '—'} {totalHours === 1 ? 'sandbox hour' : 'sandbox hours'} · Compute only</p>
          <details className="ow-itemize">
            <summary>Cost breakdown <ChevronDown size={16} aria-hidden="true" /></summary>
            <dl>
              <div><dt>{STANDARD.cpu} vCPU</dt><dd>{line(cpu)}</dd></div>
              <div><dt>{STANDARD.memoryGB} GiB memory</dt><dd>{line(memory)}</dd></div>
              <div><dt>{STANDARD.diskGB} GB disk</dt><dd>{line(disk)}</dd></div>
              {minimum > 0 && <div><dt>Minimum charge adjustment</dt><dd>{line(minimum)}</dd></div>}
              <div><dt>Model calls</dt><dd>Separate</dd></div>
            </dl>
          </details>
        </div>
        <dl>{rivals.map(row => <div key={row.name}>
          <dt><img src={row.logo} width="24" height="24" alt="" />{row.name}</dt>
          <dd>{total(row)}</dd>
        </div>)}</dl>
      </div>
    </div>
  </div>;
}
