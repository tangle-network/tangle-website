import { useEffect, useId, useState } from 'react';
import { Button, Input, Select, SelectContent, SelectItem, SelectTrigger } from '@tangle-network/ui/primitives';
import { Minus, Plus, Printer, RotateCcw } from 'lucide-react';
import type { Rates } from '../home/price';
import { bill, days, examples, sizes, type Workload } from '../../data/sandbox-receipt';

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format;
const number = new Intl.NumberFormat('en-US').format;

function Quantity({ label, value, min, max, change }: {
  label: string; value: number; min: number; max: number; change: (n: number) => void;
}) {
  const id = useId();
  const [draft, update] = useState(String(value));
  useEffect(() => update(String(value)), [value]);
  const valid = (s: string) => /^\d+$/.test(s) && +s >= min && +s <= max;
  function edit(text: string) {
    update(text);
    if (valid(text)) change(+text);
  }
  return <div className="quantity">
    <label htmlFor={id}>{label}</label>
    <div className="stepper">
      <Button variant="ghost" size="icon" aria-label={'Decrease ' + label} disabled={value <= min}
        onClick={() => edit(String(value - 1))}><Minus /></Button>
      <Input id={id} type="number" min={min} max={max} step={1} value={draft} inputMode="numeric"
        onFocus={event => event.target.select()} onChange={event => edit(event.target.value)}
        onBlur={() => update(String(value))} aria-invalid={!valid(draft)} />
      <Button variant="ghost" size="icon" aria-label={'Increase ' + label} disabled={value >= max}
        onClick={() => edit(String(value + 1))}><Plus /></Button>
    </div>
    {!valid(draft) && <span role="alert">{number(min)}–{number(max)}</span>}
  </div>;
}

export default function Bills({ rates }: { rates: Rates }) {
  const [job, set] = useState(examples[0]);
  const change = (key: keyof Workload) => (n: number) => set(old => ({ ...old, [key]: n }));
  const { size, hours, sandboxes, disk, volume } = job;
  const calc = bill(rates, job);
  const shape = sizes[size];
  const titles = sizes.map(s => s.name + ' · ' + s.cpu + ' vCPU · ' + s.memory + ' GB RAM');
  const lines = [
    ['Shared CPU', calc.cpuCost], ['Memory', calc.ramCost], ['Sandbox disk', calc.diskCost],
    ['Durable volume', calc.volumeCost],
  ] as const;
  const price = money(calc.total);
  return <div className="bill-layout" data-theme="light">
    <div className="printer">
      <div className="till-slot" aria-hidden="true" />
      <div className="till-slip light" role="group" aria-label="Sandbox estimate">
        <div className="slip-title">
          <span><img src="/images/providers/price/tangle-knot.svg" width="32" height="32" alt="" />Tangle</span>
          <Button variant="ghost" size="md" onClick={() => set(examples[0])}><RotateCcw />Reset</Button>
        </div>
        <div className="slip-form">
          <Quantity label="Sandboxes" value={sandboxes} min={1} max={10000} change={change('sandboxes')} />
          <Quantity label="Hours a day" value={hours} min={1} max={24} change={change('hours')} />
          <div className="shape">
            <label htmlFor="receipt-shape">Machine</label>
            <Select value={String(size)} onValueChange={v => change('size')(Number(v))}>
              <SelectTrigger id="receipt-shape" size="lg">{titles[size]}</SelectTrigger>
              <SelectContent className="light">
                {titles.map((title, index) => <SelectItem value={String(index)} key={title}>{title}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <Quantity label="Disk (GB)" value={disk} min={1} max={10000} change={change('disk')} />
          <Quantity label="Volume (GB)" value={volume} min={0} max={10000} change={change('volume')} />
        </div>
        <div className="slip-items">
          {lines.map(([label, amount]) => <div key={label}><span>{label}</span><i />{money(amount)}</div>)}
          <div className="floor">{calc.floor >= .005 ? <><span>Hourly minimum</span><i />{money(calc.floor)}</> : <span>Model calls billed separately</span>}</div>
        </div>
        <div className="slip-total">
          <span>{days} days<small>{number(calc.runtime)} sandbox-hours</small></span>
          <output aria-live="polite" data-long={price.length > 10}>{price}</output>
        </div>
        <div className="slip-tail"><span>${calc.hourly.toFixed(4)} per sandbox-hour</span>
          <Button variant="ghost" size="md" onClick={() => window.print()}><Printer />Print</Button>
        </div>
      </div>
    </div>
    <div className="comparison">
      <h3>Same workload, other clouds.</h3>
      <div className="example-choices" role="group" aria-label="Worked examples">
        {examples.map(example => <Button variant="bare" key={example.sandboxes}
          aria-pressed={Object.entries(example).every(([key, value]) => job[key as keyof Workload] === value)}
          onClick={() => set(example)}>
          <strong>{example.sandboxes} sandboxes</strong><span>{example.disk} GB disk · {money(bill(rates, example).total)}</span>
        </Button>)}
      </div>
      <p className="basis">{shape.cpu} vCPU · {shape.memory} GB RAM · {disk} GB disk · {volume} GB volume</p>
      <div className="cloud-list">
        <div className="cloud-heading"><span>Provider</span><span>CPU + RAM</span><span>With storage</span></div>
        <div className="cloud ours"><span><img alt="" src="/images/providers/price/tangle-knot.svg" />Tangle</span>
          <span>{money(calc.cpuCost + calc.ramCost)}</span><b>{price}</b></div>
        {calc.providers.map(provider => <div className="cloud" key={provider.name}>
          <span><img src={provider.logo} alt="" />{provider.name}</span>
          <span>{money(provider.compute)}</span>
          {typeof provider.total === 'number' ? <b>{money(provider.total)}</b> : <small>{provider.total}</small>}
        </div>)}
      </div>
      <p>Full CPU use, before plans, credits, data transfer and model calls. Disk runs with each sandbox. Volumes stay all month.</p>
      <p>Keep large files on a durable volume for <strong>{money(rates.volumeGBMonthUsd)} per GB a month</strong>. They survive when you delete the sandbox.</p>
    </div>
  </div>;
}
