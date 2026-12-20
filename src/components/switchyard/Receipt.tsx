import { useEffect, useId, useState } from 'react';
import { ChevronDown, Link2, Minus, Plus, Printer } from 'lucide-react';
import { Button, Input, SegmentedControl } from '@tangle-network/ui/primitives';
import { createCopyFeedback } from '@tangle-network/ui/code-presentation';
import { comparisonPrices, computeCost, machines } from '../../data/compute-prices.mjs';
import { STANDARD, type Rates } from '../home/price';
import { DAYS, money, receipt } from '../pricing/estimate.mjs';

const periods = [
  {value: '1', label: '1 day'},
  {value: String(DAYS), label: DAYS + ' days'},
];
const machine = machines.find(m => m.cpu === STANDARD.cpu && m.memory === STANDARD.memoryGB)!;
const number = new Intl.NumberFormat('en-US', {maximumFractionDigits: 6});
const rate = new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD', maximumFractionDigits: 9});
const validCount = (n: number) => Number.isSafeInteger(n) && n >= 1;
const validHours = (n: number) => n > 0 && n <= 24;

function Quantity({label, value, change, invalid, hours}: {
  label: string; value: string; change: (value: string) => void; invalid: boolean; hours?: boolean;
}) {
  const id = useId();
  const n = Number(value);
  return <div className="quantity">
    <label htmlFor={id}>{label}</label>
    <div className="stepper">
      <Button type="button" size="icon-sm" variant="ghost" aria-label={'Decrease ' + label.toLowerCase()}
        disabled={invalid || n <= 1} onClick={() => change(String(n - 1))}><Minus/></Button>
      <Input type="number" id={id} min={hours ? 0 : 1} max={hours ? 24 : undefined} step={hours ? 'any' : 1}
        inputMode={hours ? 'decimal' : 'numeric'} value={value} onFocus={event => event.target.select()}
        aria-invalid={invalid} aria-describedby={invalid ? 'bill-error' : undefined}
        onChange={event => change(event.target.value)}/>
      <Button type="button" size="icon-sm" variant="ghost" aria-label={'Increase ' + label.toLowerCase()}
        disabled={invalid || (hours ? n >= 24 : !validCount(n + 1))}
        onClick={() => change(String(hours ? Math.min(24, n + 1) : n + 1))}><Plus/></Button>
    </div>
  </div>;
}

function BillActions({query, disabled}: {query: string; disabled: boolean}) {
  const [label, setLabel] = useState('Copy bill link');
  const [feedback] = useState(() => createCopyFeedback(state => {
    setLabel(state.copied ? 'Link copied' : state.status && !state.pending ? 'Copy failed' : 'Copy bill link');
  }));
  return <div className="bill-actions">
    <Button type="button" variant="bare" disabled={disabled} onClick={() => window.print()}>
      <Printer size={16} aria-hidden="true"/>Print
    </Button>
    <Button type="button" variant="bare" disabled={disabled} aria-live="polite"
      onClick={() => void feedback.copy(new URL('/?' + query + '#bill', location.origin).href)}>
      <Link2 size={16} aria-hidden="true"/>{label}
    </Button>
  </div>;
}

export default function Receipt({rates}: {rates: Rates}) {
  const [days, setDays] = useState('1');
  const [hours, setHours] = useState('24');
  const [count, setCount] = useState('200');

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const agents = Number(params.get('agents')), duration = Number(params.get('hours'));
    if (validCount(agents) && validHours(duration)) {
      setCount(String(agents));
      setHours(String(duration));
      if (params.get('days') === String(DAYS)) setDays(String(DAYS));
    }
  }, []);

  const agents = Number(count), daily = Number(hours);
  const monthly = days === String(DAYS);
  const issue = !validCount(agents) ? 'Enter a whole number of sandboxes.'
    : !validHours(daily) ? 'Enter more than zero and up to 24 hours a day.' : undefined;
  // Keep the rows in place while the user edits. Zero machine hours
  // leave the standard machine and per-hour rates available for display.
  const bill = receipt(rates, machine, false, issue ? 0 : agents, issue ? 0 : daily);
  const quantity = monthly ? bill.machineHours : bill.dailyHours;
  const query = new URLSearchParams({agents: String(agents), hours: String(daily), days}).toString();
  const duration = daily === 24 ? (monthly ? 'around the clock' : 'all day')
    : number.format(daily) + (daily === 1 ? ' hour' : ' hours') + (monthly ? ' a day' : '');

  return <>
    <h2 id="meter-title" className="display">{!issue && agents < 1e6
      ? <>Run {number.format(agents)} {agents === 1 ? 'agent' : 'agents'}<br/>{duration}.</>
      : 'What will your agents cost?'}</h2>
    <div className="register" data-theme="website" data-plan={issue ? undefined : bill.plan.name}>
      <div className="paper-feed" aria-hidden="true"/>
      <div className="slip receipt" role="group" aria-label="Compute estimate">
        <div className="merchant">
          <span><img src="/images/providers/price/tangle-knot.svg" alt="" width="30" height="30"/>Tangle</span>
          <SegmentedControl value={days} onValueChange={setDays} options={periods} aria-label="Run time"/>
        </div>
        <div className="order">
          <Quantity label="Sandboxes" value={count} invalid={!validCount(agents)} change={setCount}/>
          <span aria-hidden="true">×</span>
          <Quantity label="Hours a day" value={hours} invalid={!validHours(daily)} change={setHours} hours/>
        </div>
        <dl className="charges">
          {bill.lines.map(line => <div key={line.name}><dt>{line.name}</dt><dd>{issue ? '—' : money(monthly ? line.month : line.day)}</dd></div>)}
        </dl>
        <dl className="subtotal" aria-live="polite" aria-atomic="true">
          <div className="ours">
            <dt>Compute<small>{issue ? <span id="bill-error" role="alert">{issue}</span>
              : <>{number.format(quantity)} machine {quantity === 1 ? 'hour' : 'hours'}</>}</small></dt>
            <dd>{!issue ? money(monthly ? bill.usage : bill.dailyHours * bill.hourly) : '—'}</dd>
          </div>
        </dl>
        <div className="inference">Model inference <span>Billed separately</span></div>
        <div className="bill-clouds">
          <h3>Other clouds at full load</h3>
          {comparisonPrices(machine, bill.hourly).filter(row => !('ours' in row)).map(row =>
            <details key={row.name} name="cloud">
              <summary>
                <img src={row.logo} width="20" height="20" alt=""/>{row.name}
                <ChevronDown size={16} aria-hidden="true"/><i/>
                <span>{issue ? '—' : money(computeCost(row, quantity))}</span>
              </summary>
              <p>{'instance' in row && <>{row.instance} · us-east-1 · </>}{rate.format(row.hourlyUsd)} × {issue ? '—' : number.format(quantity)} h</p>
            </details>
          )}
        </div>
        <div className="bill-plan">
          <a href="#pricing">{issue ? 'Plans' : bill.plan.name} ↓</a>
          <a href="/pricing/#compare">Compare rates →</a>
        </div>
        {!issue && monthly && bill.plan.fee > 0 && <dl className="charges plan-items">
          <div><dt>Monthly fee</dt><dd>{money(bill.plan.fee)}</dd></div>
          <div><dt>Usage credit</dt><dd>−{money(bill.credit)}</dd></div>
          <div><dt>With plan</dt><dd>{money(bill.month)}</dd></div>
        </dl>}
        <p className="bill-print">
          {bill.plan.name} · {number.format(agents)} {agents === 1 ? 'sandbox' : 'sandboxes'} × {number.format(daily)} h/day
          {' '}× {days} {monthly ? 'days' : 'day'}
        </p>
        <BillActions key={query} query={query} disabled={!!issue}/>
      </div>
    </div>
  </>;
}
