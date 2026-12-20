import { useEffect, useState } from 'react';
import { Link2, Minus, Plus, Printer } from 'lucide-react';
import { Button, Input, SegmentedControl } from '@tangle-network/ui/primitives';
import { writeClipboard } from '@tangle-network/ui/code-presentation';
import { Wire } from '@tangle-network/ui/story';
import { comparisonPrices, computeCost } from '../../data/compute-prices.mjs';
import { type Rates, standardHour } from '../home/price';
import { money, DAYS } from '../pricing/estimate.mjs';
import { fleet, machine, quote } from './fleet';

const number = new Intl.NumberFormat('en-US');
const unitRate = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 5, maximumFractionDigits: 5 });
const quantities = {
  count: { label: 'Agents at once', min: 1, step: 1, error: 'Enter a positive whole number.' },
  hours: { label: 'Hours a day each', min: 0.25, step: 0.25, error: 'Use ¼ to 24 hours in ¼-hour steps.' },
};
type Quantity = keyof typeof quantities;

function valid(key: Quantity, value: string) {
  const n = Number(value);
  return key === 'count' ? Number.isSafeInteger(n) && n > 0 : n > 0 && n <= 24 && Number.isInteger(n * 4);
}

function Stepper({ name, value, change }: { name: Quantity; value: string; change: (value: string) => void }) {
  const { label, min, step, error } = quantities[name];
  const ok = valid(name, value);
  const id = 'cr-' + name;
  const max = name === 'hours' ? 24 : undefined;
  const adjust = (amount: number) => change(String(Math.max(min, Math.min(max ?? Number.MAX_SAFE_INTEGER, Number(value) + amount * step))));
  return <div className="cr-quantity">
    <label htmlFor={id}>{label}</label>
    <div className="cr-stepper">
      <Button size="icon-sm" variant="ghost" aria-label={'Decrease ' + label.toLowerCase()}
        onClick={() => adjust(-1)} disabled={!ok || Number(value) <= min}><Minus /></Button>
      <Input id={id} type="number" min={min} max={max} step={step} inputMode={name === 'hours' ? 'decimal' : 'numeric'}
        value={value} onChange={e => change(e.target.value)} onFocus={e => e.target.select()}
        aria-invalid={!ok} aria-describedby={ok ? undefined : id + '-error'} />
      <Button size="icon-sm" variant="ghost" aria-label={'Increase ' + label.toLowerCase()}
        onClick={() => adjust(1)} disabled={!ok || Number(value) === (max ?? Number.MAX_SAFE_INTEGER)}><Plus /></Button>
    </div>
    {!ok && <span id={id + '-error'} role="alert">{error}</span>}
  </div>;
}

export default function Bill({ rates }: { rates: Rates }) {
  const [agents, setAgents] = useState(String(fleet.agents));
  const [hours, setHours] = useState(String(fleet.hours));
  const [period, setPeriod] = useState('day');
  const [notice, setNotice] = useState('');
  const bill = valid('count', agents) && valid('hours', hours) ? quote(rates, Number(agents), Number(hours)) : null;
  const monthly = period === 'month';
  const span = bill && (monthly ? bill.machineHours : bill.dailyHours);
  const providers = comparisonPrices(machine, standardHour(rates));
  const amount = bill ? money(monthly ? bill.month : bill.hourly * bill.dailyHours) : '—';

  useEffect(() => {
    const params = new URL(location.href).searchParams;
    const count = params.get('agents') ?? '';
    const duration = params.get('hours') ?? '';
    if (valid('count', count) && valid('hours', duration)) {
      setAgents(count);
      setHours(duration);
      if (params.get('period') === 'month') setPeriod('month');
    }
  }, []);
  useEffect(() => { setNotice(''); }, [agents, hours, period]);
  const share = async () => {
    const url = new URL('/', location.origin);
    url.search = new URLSearchParams({ agents, hours, period }).toString();
    url.hash = 'bill';
    try {
      await writeClipboard(url.href);
      setNotice('Link copied');
    } catch { setNotice(url.href); }
  };
  return <div className="cr-cost">
    <div className="cr-estimate">
      <h2 id="bill-title" className="display">One bill for the fleet.</h2>
      <p className="lead">Run each agent on {machine.cpu} shared vCPUs with {machine.memory} GiB of memory. Bring your own model key or pay for calls through Tangle Router.</p>
    </div>
    <div className="cr-printer" data-theme="website">
      <svg className="cr-meter" viewBox="0 0 180 100" preserveAspectRatio="none" data-circuit="" aria-hidden="true">
        {[-2, -1, 0, 1, 2].map(i => <Wire key={i} variant="bundle"
          d={'M' + (48 + i * 7) + ' 0 C' + (48 + i * 7) + ' 66 ' + (90 + i * 7) + ' 34 ' + (90 + i * 7) + ' 100'} />)}
      </svg>
      <div className="cr-slot" aria-hidden="true" />
      <div className="cr-receipt" role="group" aria-label="Compute receipt">
        <div className="cr-merchant">
          <span className="cr-logo"><img width="30" height="30" src={providers[0].logo} alt="" />Tangle</span>
          <b className="cr-print-term">{monthly ? DAYS + ' days' : '1 day'} · Estimate</b>
          <SegmentedControl size="sm" aria-label="Billing period" value={period} onValueChange={setPeriod}
            options={[{ value: 'day', label: '1 day' }, { value: 'month', label: DAYS + ' days' }]} />
        </div>
        <div className="cr-fields">
          <Stepper name="count" value={agents} change={setAgents} />
          <Stepper name="hours" value={hours} change={setHours} />
        </div>
        <dl className="cr-lines">
          {(bill?.lines ?? quote(rates).lines).map(line =>
            <div key={line.name}><dt>{line.name}</dt><dd>{bill ? money(monthly ? line.month : line.day) : '—'}</dd></div>)}
          {monthly && bill && bill.plan.fee > 0 && <>
            <div><dt>{bill.plan.name} monthly fee</dt><dd>{money(bill.plan.fee)}</dd></div>
            <div><dt>Usage credit</dt><dd>−{money(bill.credit)}</dd></div>
          </>}
          <div><dt>Model calls</dt><dd>Separate</dd></div>
        </dl>
        <div className="cr-amount" aria-live="polite" aria-atomic="true">
          <div>{monthly ? 'Monthly bill' : 'Daily compute'}
            <small>{span ? number.format(span) + (span === 1 ? ' sandbox hour' : ' sandbox hours') : 'Enter agents and hours'}</small>
          </div>
          <strong data-long={amount.length > 10 || undefined}>{amount}</strong>
        </div>
        <div className="cr-breakdown">
          <span>{bill ? (monthly ? 'Daily average' : DAYS + ' days') + ' on ' + bill.plan.name : 'Estimate'}</span>
          <b>{bill ? money(monthly ? bill.day : bill.month) : '—'}</b>
        </div>
        <div className="cr-slip-actions">
          <Button variant="ghost" size="sm" disabled={!bill} onClick={() => window.print()}><Printer />Print</Button>
          <Button variant="ghost" size="sm" disabled={!bill} onClick={share}><Link2 />Copy bill link</Button>
        </div>
        <span className="cr-confirm" role="status">{notice}</span>
      </div>
    </div>
    <div className="cr-rivals">
      <h3>{monthly ? DAYS + ' days' : '1 day'} of compute at full load</h3>
      {providers.map(row => <div key={row.name}>
        <img width="24" height="24" src={row.logo} alt="" />
        <span>{row.name}{row === machine.ec2 && <small>{machine.ec2.instance} · us-east-1</small>}</span>
        <span className="cr-rate">{unitRate.format(row.hourlyUsd)}/h</span>
        <b>{span ? money(computeCost(row, span)) : '—'}</b>
      </div>)}
      <a href="/pricing/#estimate" className="mk-btn mk-ghost" data-track="bill-pricing" data-cta="bill-pricing">Compare machine sizes →</a>
    </div>
  </div>;
}
