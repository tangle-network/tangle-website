import { useEffect, useId, useMemo, useState } from 'react';
import { Button, Input, Select, SelectContent, SelectItem, SelectTrigger } from '@tangle-network/ui/primitives';
import { Minus, Plus, Printer, RotateCcw } from 'lucide-react';
import { bill, homeJobs, type ReceiptMeter, type Workload } from '../../data/sandbox-receipt';
import { shapes, range, volumeLimit } from '../../data/sandbox-sizes.mjs';
import { comparisonPrices } from '../../data/compute-prices.mjs';
import { compareEC2 } from '../pricing/compare';
import { DAYS, money, number } from '../pricing/estimate.mjs';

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

export default function Bills({ rates, maxDisk }: { rates: ReceiptMeter; maxDisk: number }) {
  const examples = useMemo(() => homeJobs(rates), [rates]);
  const [job, set] = useState(examples[0]);
  const change = (key: keyof Workload) => (n: number) => set(old => ({ ...old, [key]: n }));
  const { size, hours, sandboxes, disk, volume } = job;
  const calc = bill(rates, job);
  const providers = comparisonPrices(calc);
  const shape = shapes[size];
  const titles = shapes.map(s => s.name + ' · ' + s.cpu + ' vCPU · ' + s.memory + ' GiB RAM');
  const price = money(calc.usage);
  const maxVolume = volumeLimit(rates.volumeStorage.bytesPerGb);
  return <div className="bill-layout" data-theme="light">
    <div className="printer">
      <div className="till-slot" aria-hidden="true" />
      <div className="till-slip light" role="group" aria-label="Sandbox estimate">
        <div className="slip-title">
          <span><img src="/images/providers/price/tangle-knot.svg" width="32" height="32" alt="" />Tangle</span>
          <Button variant="ghost" size="md" onClick={() => set(examples[0])}><RotateCcw />Reset</Button>
        </div>
        <div className="slip-form">
          <Quantity label="Sandboxes" value={sandboxes} min={range.sandboxes.min} max={range.sandboxes.max} change={change('sandboxes')} />
          <Quantity label="Hours a day" value={hours} min={1} max={range.hours.max} change={change('hours')} />
          <div className="shape">
            <label htmlFor="receipt-shape">Machine</label>
            <Select value={String(size)} onValueChange={v => change('size')(Number(v))}>
              <SelectTrigger id="receipt-shape" size="lg">{titles[size]}</SelectTrigger>
              <SelectContent className="light">
                {titles.map((title, index) => <SelectItem value={String(index)} key={title}>{title}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <Quantity label="Disk (GiB)" value={disk} min={range.diskGB.min} max={maxDisk} change={change('disk')} />
          <Quantity label="Volume (GB)" value={volume} min={range.volumeGB.min} max={maxVolume} change={change('volume')} />
        </div>
        <div className="slip-items">
          {calc.lines.filter(line => line.id !== 'minimum').map(line =>
            <div key={line.id}><span>{line.name}</span><i />{money(line.month)}</div>)}
          <div className="floor">{calc.lines[3].month > 0
            ? <><span>Hourly minimum</span><i />{money(calc.lines[3].month)}</>
            : <span>Model calls billed separately</span>}</div>
        </div>
        <div className="slip-total">
          <span>{DAYS} days<small>{number(calc.machineHours)} <span>sandbox-hours</span></small></span>
          <output aria-live="polite" data-long={price.length > 10}>{price}</output>
        </div>
        <div className="slip-tail"><span>${calc.hourly.toFixed(4)} per sandbox-hour</span>
          <Button variant="ghost" size="md" onClick={() => window.print()}><Printer />Print</Button>
        </div>
      </div>
    </div>
    <div className="comparison">
      <h3>Compare monthly costs.</h3>
      <div className="example-choices" role="group" aria-label="Worked examples">
        {examples.map(example => <Button variant="bare" key={example.sandboxes}
          aria-pressed={Object.entries(example).every(([key, value]) => job[key as keyof Workload] === value)}
          onClick={() => set(example)}>
          <strong>{example.sandboxes} sandboxes</strong><span>{example.disk} GiB disk · {money(bill(rates, example).usage)}</span>
        </Button>)}
      </div>
      <p className="basis">
        {shape.cpu} vCPU · {shape.memory} GiB RAM · {disk} GiB disk each<br />
        {number(sandboxes)} {sandboxes === 1 ? 'sandbox' : 'sandboxes'} × {hours} h/day · {volume} GB stored
      </p>
      <div className="cloud-list" role="table" aria-label="Compute and storage charges">
        <div className="cloud-heading" role="row">
          <span role="columnheader">Provider</span><span role="columnheader">CPU + RAM</span><span role="columnheader">With storage</span>
        </div>
        {providers.map(row => <div key={row.name} className={row.name === 'Tangle' ? 'cloud ours' : 'cloud'} role="row">
          <span role="rowheader"><img src={row.logo} alt="" />
            <span>{row.name}{row.detail && <small>{row.detail}</small>}</span>
          </span>
          <span role="cell">{row.compute == null ? '—' : money(row.compute)}</span>
          <span role="cell">{row.total == null ? <small>{row.reason}</small> : <b>{money(row.total)}</b>}</span>
        </div>)}
      </div>
      <p className="breakpoint"><strong>{compareEC2(calc, maxDisk, providers)}</strong></p>
      <p>Full CPU use before plan fees, credits, data transfer and model calls. <a href="/pricing/#estimate">Price a dedicated CPU</a>.</p>
      <p>Volumes keep files between runs. Detached volumes cost{' '}
        <strong>{money(rates.volumeStorage.usdPerGbMonth)} per GB a month</strong> across your account.</p>
    </div>
  </div>;
}
