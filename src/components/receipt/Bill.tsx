import { useState } from 'react';
import { Input } from '@tangle-network/ui/primitives';
import { Wire, type PriceRow } from '@tangle-network/ui/story';
import { STANDARD, SIGN_UP, type Rates } from '../home/price';
import { estimate, money } from '../pricing/estimate.mjs';

type Props = { rates: Rates; clouds: PriceRow[] };
const decimal = new Intl.NumberFormat('en-US');

function Quantity({ label, value, max, change }: {
  label: string; value: number; max: number; change: (value: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));
  const valid = /^\d+$/.test(draft) && +draft >= 1 && +draft <= max;
  return (
    <label className="till-qty">
      {label}
      <Input type="number" min={1} max={max} step={1} value={draft} inputMode="numeric"
        onFocus={(e) => e.target.select()}
        onChange={({ target }) => {
          setDraft(target.value);
          if (Number.isInteger(+target.value) && +target.value >= 1 && +target.value <= max) change(+target.value);
        }}
        onBlur={() => setDraft(String(value))} aria-invalid={!valid} />
      {!valid && <span role="alert">Enter 1–{decimal.format(max)}</span>}
    </label>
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

export default function Bill({ rates, clouds: [tangle, ...rivals] }: Props) {
  const [agents, setAgents] = useState(200);
  const [hours, setHours] = useState(24);
  const span = agents * hours;
  const total = span * tangle.hourlyUsd;
  const { plan } = estimate({ agents, hours, hourly: tangle.hourlyUsd });

  return (
    <div className="wrap till-layout">
      <div className="till-intro">
        <h1 id="hero-title">Run {decimal.format(agents)} {agents === 1 ? 'agent' : 'agents'}<br />
          <em>{hours === 24 ? 'all day' : 'for ' + hours + (hours === 1 ? ' hour' : ' hours')}.</em>
        </h1>
        <p className="lead">Tangle gives each agent its own Linux sandbox. Bring your model plan and pay for compute by the second.</p>
        <div className="cta">
          <a className="mk-btn mk-primary" href={SIGN_UP} data-cta="hero-create-account" data-track="hero-create-account">
            Create account <span aria-hidden="true">→</span>
          </a>
          <a className="mk-btn mk-ghost" href="/agent/" data-open-start="" data-cta="hero-prompt" data-track="hero-prompt">Get a setup prompt</a>
        </div>
      </div>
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
            <a href="/pricing/" data-track="hero-price-basis" data-cta="hero-price-basis">{plan.name} ↗</a>
          </div>
          <div className="till-quantities">
            <Quantity value={agents} label="Agents" max={1000} change={setAgents} />
            <span aria-hidden="true">×</span>
            <Quantity value={hours} label="Hours each" max={24} change={setHours} />
          </div>
          <div className="till-lines">
            {charges(rates, span, total).map(item =>
              <div key={item.name}>{item.name}<i />{item.amount}</div>)}
          </div>
          <div className="till-total" aria-live="polite" aria-atomic="true">
            <div>Compute<small>{decimal.format(span)} sandbox {span === 1 ? 'hour' : 'hours'}</small></div>
            <strong>{money(total)}</strong>
          </div>
          <div className="till-rivals">
            <h2>Same job on other clouds</h2>
            <div className="till-lines">
              {rivals.map(row => (
                <div key={row.name}>
                  <img src={row.logo} width="20" height="20" alt="" />
                  <span>{row.name}</span><i />{money(row.hourlyUsd * span)}
                </div>
              ))}
            </div>
          </div>
          <a className="till-rates" href="/pricing/#compare">Compare rates <span aria-hidden="true">→</span></a>
        </div>
      </div>
    </div>
  );
}
