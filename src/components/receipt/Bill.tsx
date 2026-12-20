import { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Minus, Plus, Printer } from 'lucide-react';
import { Button, Input, SegmentedControl } from '@tangle-network/ui/primitives';
import { Wire } from '@tangle-network/ui/story';
import type { CloudRate } from '../../data/price-day';
import { computeCost } from '../../data/compute-prices.mjs';
import ShareLink from './ShareLink';
import { STANDARD, SIGN_UP, type Rates } from '../home/price';
import { DAYS, money, receipt } from '../pricing/estimate.mjs';

type Props = { rates: Rates; clouds: CloudRate[] };
const agentMax = 10000;
const hoursMax = 24;
const valid = (text: string, max: number, step = 1) =>
  /^\d+(\.\d+)?$/.test(text) && +text >= step && +text <= max && Number.isInteger(+text / step);
const decimal = new Intl.NumberFormat('en-US');
const rate = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 9 });
const machine = { cpu: STANDARD.cpu, memory: STANDARD.memoryGB };
type Estimate = ReturnType<typeof receipt>;

const providerId = (row: CloudRate) => row.instance ? 'ec2' : row.name.toLowerCase().replaceAll(' ', '-');

// Compare the two amounts as printed on the slip, including half-cent cases.
const cents = (amount: number) => Number(money(amount).replace(/\D/g, ''));
function difference(theirs: number, ours: number) {
  const delta = cents(theirs) - cents(ours);
  if (delta === 0) return 'Same compute price as Tangle';
  return money(Math.abs(delta) / 100) + (delta > 0 ? ' more' : ' less') + ' than Tangle';
}

function Quantity({ label, value, max, step = 1, change }: {
  label: string; value: number; max: number; step?: number; change: (value: number) => void;
}) {
  const id = useId();
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);
  const edit = (text: string) => {
    setDraft(text);
    if (valid(text, max, step)) change(+text);
  };
  const invalid = !valid(draft, max, step);
  return (
    <div className="till-qty">
      <label htmlFor={id}>{label}</label>
      <span className="till-on-paper">{decimal.format(value)}</span>
      <div className="till-stepper">
        <Button type="button" variant="ghost" size="icon-sm" aria-label={'Decrease ' + label.toLowerCase()}
          onClick={() => edit(String(value - step))} disabled={value <= step}><Minus /></Button>
        <Input id={id} type="number" min={step} max={max} step={step} value={draft} inputMode={step === 1 ? 'numeric' : 'decimal'}
          onFocus={(e) => e.target.select()} onChange={e => edit(e.target.value)}
          onBlur={() => setDraft(String(value))} aria-invalid={invalid} aria-describedby={invalid ? id + '-error' : undefined} />
        <Button type="button" variant="ghost" size="icon-sm" aria-label={'Increase ' + label.toLowerCase()}
          onClick={() => edit(String(value + step))} disabled={value === max}><Plus /></Button>
      </div>
      {invalid && <span role="alert" id={id + '-error'}>{step === 1 ? 'Enter 1–' + decimal.format(max) : '0.25–24 in ¼ hours'}</span>}
    </div>
  );
}

// Keep the monthly plan and the daily slip on the same inputs. The plan
// cards remain static Astro content around this second copy of the bill.
function Month({ bill }: { bill: Estimate }) {
  const { agents, hours, usage, plan, credit, month } = bill;
  return (
    <aside className="month-paper light" aria-labelledby="month-title">
      <div className="month-heading">
        <h3 id="month-title">{DAYS} days on {plan.name}</h3>
        <a href="#price-day">Edit <span aria-hidden="true">↑</span></a>
      </div>
      <div className="till-lines">
        <div>
          <span>{decimal.format(agents)} {agents === 1 ? 'agent' : 'agents'} × {hours} {hours === 1 ? 'hour' : 'hours'} a day</span>
          <i />{money(usage)}
        </div>
        <div>Monthly fee<i />{money(plan.fee)}</div>
        {credit > 0 && <div>Included usage<i />−{money(credit)}</div>}
      </div>
      <div className="job-subtotal">Before model costs<b>{money(month)}</b></div>
    </aside>
  );
}

export default function Bill({ rates, clouds: [tangle, ...rivals] }: Props) {
  const [agents, setAgents] = useState(200);
  const [hours, setHours] = useState(24);
  const [period, setPeriod] = useState<'day' | 'month'>('day');
  const [month, setMonth] = useState<HTMLElement | null>(null);
  const [provider, compare] = useState<string>();
  useEffect(() => {
    setMonth(document.getElementById('month-bill'));
    const params = new URLSearchParams(location.search);
    const count = params.get('agents') ?? '';
    const duration = params.get('hours') ?? '';
    if (valid(count, agentMax) && valid(duration, hoursMax, 0.25)) {
      setAgents(+count);
      setHours(+duration);
      if (params.get('days') === String(DAYS)) setPeriod('month');
      const target = params.get('compare');
      if (target && rivals.some(row => providerId(row) === target)) compare(target);
    }
  }, []);
  const monthly = period === 'month';
  const link = '/?agents=' + agents + '&hours=' + hours + (monthly ? '&days=' + DAYS : '') +
    (provider ? '&compare=' + provider + '#cloud-rates' : '');
  const bill = receipt(rates, machine, false, agents, hours);
  const { plan, credit } = bill;
  const span = monthly ? bill.machineHours : bill.dailyHours;
  const total = monthly ? bill.month : span * bill.hourly;
  const allDay = !monthly && hours === 24;

  return (
    <div className="wrap till-layout">
      <div className="till-intro">
        <h1 id="hero-title" data-long={agents >= 1000 || total >= 1000 || undefined}>
          Run {decimal.format(agents)} {agents === 1 ? 'agent' : 'agents'}<br />
          {allDay ? 'all day ' : ''}for <em>{money(total)}{monthly ? '' : '.'}</em>{monthly && <> a&nbsp;month.</>}
        </h1>
        <p className="lead">
          {allDay ? 'Tangle runs each agent in its own Linux sandbox. Pay by the second.' :
            'Each agent gets its own Tangle sandbox for ' + hours + (hours === 1 ? ' hour' : ' hours') +
            (monthly ? ' a day for ' + DAYS + ' days.' : '.')}
        </p>
        <div className="cta">
          <a className="mk-btn mk-primary" href={SIGN_UP} data-cta="hero-create-account" data-track="hero-create-account">
            Create account <span aria-hidden="true">→</span>
          </a>
          <a className="mk-btn mk-ghost" href="/agent/" data-open-start="" data-cta="hero-prompt" data-track="hero-prompt">
            <span className="till-prompt">Get a setup prompt</span><span className="till-short">Setup prompt</span>
          </a>
        </div>
      </div>
      {month && createPortal(<Month bill={bill} />, month)}
      <div className="till-register" data-theme="website">
        <svg className="till-wires" aria-hidden="true" viewBox="0 0 500 200" preserveAspectRatio="none">
          {[0, 7, 14, 21, 28].map(n =>
            <Wire key={n} d={'M ' + (430 + n) + ' 200 V 115 Q ' + (430 + n) + ' ' + (42 - n) + ' ' + (490 + n) + ' ' + (42 - n) + ' H 600'}
              variant="bundle" flow={n % 2 === 0 ? 'reverse' : 'forward'} />)}
        </svg>
        <div className="till-slot" aria-hidden="true" />
        <div className="till-slip light" aria-label="Compute estimate" role="group">
          <div className="till-mark">
            <span><img src={tangle.logo} width="31" height="31" alt=""/>Tangle</span>
            <SegmentedControl aria-label="Billing period" size="sm" value={period} onValueChange={setPeriod}
              options={[{ value: 'day', label: '1 day' }, { value: 'month', label: DAYS + ' days' }]} />
            <b className="till-on-paper">{monthly ? DAYS + ' days' : '1 day'}</b>
          </div>
          <div className="till-quantities">
            <Quantity value={agents} label="Agents at once" max={agentMax} change={setAgents} />
            <span aria-hidden="true">×</span>
            <Quantity value={hours} label={monthly ? 'Hours per day' : 'Hours each'} max={hoursMax} step={0.25} change={setHours} />
          </div>
          <div className="till-lines">
            {bill.lines.map(line => <div key={line.name}>{line.name}<i />{money(line[period])}</div>)}
            {monthly && plan.fee > 0 && <>
              <div>{plan.name} fee<i />{money(plan.fee)}</div>
              <div>Usage credit<i />−{money(credit)}</div>
            </>}
            <details className="till-models">
              <summary>Model calls<ChevronDown size={15} aria-hidden="true" /><i /><span>Billed separately</span></summary>
              <p>Use your own API key or subscription, or pay for tokens through Tangle Router.</p>
            </details>
          </div>
          <div className="till-total" aria-live="polite" aria-atomic="true">
            <div>{monthly ? 'Month' : 'Compute'}
              <small>{decimal.format(span)} sandbox {span === 1 ? 'hour' : 'hours'}</small>
            </div>
            <strong>{money(total)}</strong>
          </div>
          <div className="till-rivals" id="cloud-rates">
            <h2>Same job on other clouds</h2>
            <p>Full CPU usage, before plan fees</p>
            <div className="till-lines">
              {rivals.map(row => (
                <details key={row.name} name="rate" open={provider === providerId(row)} onToggle={event => {
                  const id = providerId(row);
                  if (event.currentTarget.open) compare(id);
                  else compare(current => current === id ? undefined : current);
                }}>
                  <summary>
                    <img src={row.logo} width="20" height="20" alt="" />
                    <span>{row.name}</span>
                    <ChevronDown size={15} aria-hidden="true" />
                    <i />{money(computeCost(row, span))}
                  </summary>
                  <div className="till-basis">
                    {row.instance && <span>{row.instance} · us-east-1</span>}
                    <span>{rate.format(row.hourlyUsd)} × {decimal.format(span)} {span === 1 ? 'hour' : 'hours'}</span>
                    <strong>{difference(computeCost(row, span), bill.hourly * span)}</strong>
                    <a href={row.href}>{row.instance ? 'Compare machine sizes' : 'Compare with ' + row.name} <span aria-hidden="true">→</span></a>
                  </div>
                </details>
              ))}
            </div>
          </div>
          <div className="till-rates">
            <a href={tangle.href} data-track="hero-price-basis" data-cta="hero-price-basis">
              {plan.name} <span aria-hidden="true">↓</span>
            </a>
            <Button type="button" variant="bare" onClick={() => window.print()}><Printer size={15} />Print</Button>
            <ShareLink key={link} href={link} subject="bill" />
          </div>
          <p className="till-print">
            {plan.name} · {rate.format(bill.hourly)} per sandbox hour<br />
            <a href={link}>Reopen this estimate at tangle.tools{link}</a>
          </p>
        </div>
      </div>
    </div>
  );
}
