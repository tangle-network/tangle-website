import { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Minus, Plus, Printer } from 'lucide-react';
import { Button, Input } from '@tangle-network/ui/primitives';
import { Wire } from '@tangle-network/ui/story';
import type { CloudRate } from '../../data/price-day';
import ShareLink from './ShareLink';
import { STANDARD, SIGN_UP, type Rates } from '../home/price';
import { DAYS, estimate, money } from '../pricing/estimate.mjs';

type Props = { rates: Rates; clouds: CloudRate[] };
const agentMax = 1000;
const hoursMax = 24;
const valid = (text: string, max: number) => /^\d+$/.test(text) && +text >= 1 && +text <= max;
const decimal = new Intl.NumberFormat('en-US');

function Quantity({ label, value, max, change }: {
  label: string; value: number; max: number; change: (value: number) => void;
}) {
  const id = useId();
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);
  const edit = (text: string) => {
    setDraft(text);
    if (valid(text, max)) change(+text);
  };
  const invalid = !valid(draft, max);
  return (
    <div className="till-qty">
      <label htmlFor={id}>{label}</label>
      <span className="till-on-paper">{decimal.format(value)}</span>
      <div className="till-stepper">
        <Button type="button" variant="ghost" size="icon-sm" aria-label={'Decrease ' + label.toLowerCase()}
          onClick={() => edit(String(value - 1))} disabled={value === 1}><Minus /></Button>
        <Input id={id} type="number" min={1} max={max} step={1} value={draft} inputMode="numeric"
          onFocus={(e) => e.target.select()} onChange={e => edit(e.target.value)}
          onBlur={() => setDraft(String(value))} aria-invalid={invalid} />
        <Button type="button" variant="ghost" size="icon-sm" aria-label={'Increase ' + label.toLowerCase()}
          onClick={() => edit(String(value + 1))} disabled={value === max}><Plus /></Button>
      </div>
      {invalid && <span role="alert">Enter 1–{decimal.format(max)}</span>}
    </div>
  );
}

// Allocate the last cent to the largest outstanding fraction, so the lines
// always add up to the price on the meter, even on very short runs.
function charges(rates: Rates, hours: number, total: number) {
  const { cpu, memoryGB, diskGB } = STANDARD;
  const items = [
    { name: cpu + ' shared vCPUs', cost: cpu * rates.cpuCoreHourUsd },
    { name: memoryGB + ' GB memory', cost: memoryGB * rates.memoryGBHourUsd },
    { name: diskGB + ' GB disk', cost: diskGB * rates.diskGBHourUsd },
  ];
  const minimum = rates.minChargeHourUsd - items.reduce((sum, item) => sum + item.cost, 0);
  if (minimum > 0) items.push({ name: 'Minimum charge adjustment', cost: minimum });
  const exact = items.map(({ cost }) => cost * hours * 100);
  const cents = exact.map(Math.floor);
  const remainder = Math.round(total * 100) - cents.reduce((sum, n) => sum + n, 0);
  exact.map((n, index) => ({ index, part: n - cents[index] }))
    .sort((a, b) => b.part - a.part).slice(0, remainder).forEach(({ index }) => cents[index]++);
  return items.map(({ name }, i) => ({ name, amount: money(cents[i] / 100) }));
}

// Keep the monthly plan and the daily slip on the same inputs. The plan
// cards remain static Astro content around this second copy of the bill.
function Month({ agents, hours, hourly }: { agents: number; hours: number; hourly: number }) {
  const { usage, plan, credit, month } = estimate({ agents, hours, hourly });
  return (
    <aside className="month-paper" aria-labelledby="month-title">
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
  const [month, setMonth] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setMonth(document.getElementById('month-bill'));
    const params = new URLSearchParams(location.search);
    const count = params.get('agents') ?? '';
    const duration = params.get('hours') ?? '';
    if (valid(count, agentMax) && valid(duration, hoursMax)) {
      setAgents(+count);
      setHours(+duration);
    }
  }, []);
  const link = '/?agents=' + agents + '&hours=' + hours;
  const span = agents * hours;
  const total = span * tangle.hourlyUsd;
  const { plan } = estimate({ agents, hours, hourly: tangle.hourlyUsd });

  return (
    <div className="wrap till-layout">
      <div className="till-intro">
        <h1 id="hero-title" data-long={agents === agentMax || total >= 1000 || undefined}>
          Run {decimal.format(agents)} {agents === 1 ? 'agent' : 'agents'}<br />
          {hours === 24 ? 'all day ' : ''}for <em>{money(total)}.</em>
        </h1>
        <p className="lead">Each agent gets {hours === 24 ? 'its own Linux sandbox' :
          hours + (hours === 1 ? ' hour' : ' hours') + ' in its own Linux sandbox'} on Tangle.
          Pay for compute by the second. Model costs are separate.</p>
        <div className="cta">
          <a className="mk-btn mk-primary" href={SIGN_UP} data-cta="hero-create-account" data-track="hero-create-account">
            Create account <span aria-hidden="true">→</span>
          </a>
          <a className="mk-btn mk-ghost" href="/agent/" data-open-start="" data-cta="hero-prompt" data-track="hero-prompt">Get a setup prompt</a>
        </div>
      </div>
      {month && createPortal(<Month agents={agents} hours={hours} hourly={tangle.hourlyUsd} />, month)}
      <div className="till-register" data-theme="website">
        <svg className="till-wires" aria-hidden="true" viewBox="0 0 500 200" preserveAspectRatio="none">
          {[0, 7, 14, 21, 28].map(n =>
            <Wire key={n} d={'M ' + (430 + n) + ' 200 V 115 Q ' + (430 + n) + ' ' + (42 - n) + ' ' + (490 + n) + ' ' + (42 - n) + ' H 600'}
              variant="bundle" flow={n % 2 === 0 ? 'reverse' : 'forward'} />)}
        </svg>
        <div className="till-slot" aria-hidden="true" />
        <div className="till-slip" aria-label="Compute estimate" role="group">
          <div className="till-mark">
            <span><img src={tangle.logo} width="31" height="31" alt=""/>Tangle</span>
            <a href={tangle.href} data-track="hero-price-basis" data-cta="hero-price-basis">
              {plan.name} <span aria-hidden="true">↓</span>
            </a>
          </div>
          <div className="till-quantities">
            <Quantity value={agents} label="Agents" max={agentMax} change={setAgents} />
            <span aria-hidden="true">×</span>
            <Quantity value={hours} label="Hours each" max={hoursMax} change={setHours} />
          </div>
          <div className="till-lines">
            {charges(rates, span, total).map(item =>
              <div key={item.name}>{item.name}<i />{item.amount}</div>)}
          </div>
          <div className="till-total" aria-live="polite" aria-atomic="true">
            <div>Compute
              <small>{decimal.format(span)} sandbox {span === 1 ? 'hour' : 'hours'}</small>
            </div>
            <strong>{money(total)}</strong>
          </div>
          <div className="till-rivals">
            <h2>Same job on other clouds</h2>
            <p>Both CPUs busy, before plan fees</p>
            <div className="till-lines">
              {rivals.map(row => (
                <details key={row.name} name="rate">
                  <summary>
                    <img src={row.logo} width="20" height="20" alt="" />
                    <span>{row.name}</span>
                    <ChevronDown size={15} aria-hidden="true" />
                    <i />{money(row.hourlyUsd * span)}
                  </summary>
                  <div className="till-basis">
                    <span>${row.hourlyUsd} × {decimal.format(span)} {span === 1 ? 'hour' : 'hours'}</span>
                    <a href={row.href}>Compare with {row.name} <span aria-hidden="true">→</span></a>
                  </div>
                </details>
              ))}
            </div>
          </div>
          <div className="till-rates">
            <button type="button" onClick={() => window.print()}><Printer size={15} />Print</button>
            <ShareLink key={link} href={link} subject="bill" />
          </div>
          <p className="till-print">Compute estimate · tangle.tools<br />Model costs are separate.</p>
        </div>
      </div>
    </div>
  );
}
