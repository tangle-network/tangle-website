import { useEffect, useId, useState } from 'react';
import { Minus, Plus, Printer } from 'lucide-react';
import { Button, Input, SegmentedControl, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@tangle-network/ui/primitives';
import { Wire } from '@tangle-network/ui/story';
import { range, shapes, workload } from '../../data/sandbox-sizes.mjs';
import { comparisonPrices, diskCrossover } from '../../data/compute-prices.mjs';
import { DAYS, examples, money, number, receipt, unitPrice } from '../pricing/estimate.mjs';
import ShareLink from './ShareLink';

type Props = { rates: Parameters<typeof receipt>[0]; maxDisk: number };
type Bounds = { min: number; max: number; step: number };
type Estimate = ReturnType<typeof receipt>;

const allowed = (text: string, { min, max, step }: Bounds) =>
  /^\d+(\.\d+)?$/.test(text) && +text >= min && +text <= max && Number.isInteger(+text / step);

function Quantity({ label, value, bounds, change }: {
  label: string; value: number; bounds: Bounds; change: (next: number) => void;
}) {
  const id = useId();
  const [draft, setDraft] = useState<string>();
  const { min, max, step } = bounds;
  const text = draft ?? String(value);
  const invalid = !allowed(text, bounds);
  return <div className="till-qty">
    <label htmlFor={id}>{label}</label>
    <span className="till-on-paper">{number(value)}</span>
    <div className="till-stepper">
      <Button type="button" variant="ghost" size="icon-sm" aria-label={'Decrease ' + label.toLowerCase()}
        onClick={() => change(value - step)} disabled={value <= min}><Minus /></Button>
      <Input id={id} type="number" min={min} max={max} step={step} value={text} inputMode={step === 1 ? 'numeric' : 'decimal'}
        onFocus={e => e.target.select()} onChange={e => {
          const next = e.target.value;
          setDraft(next);
          if (allowed(next, bounds)) change(+next);
        }}
        onBlur={() => setDraft(undefined)} aria-invalid={invalid} aria-describedby={invalid ? id + '-error' : undefined} />
      <Button type="button" variant="ghost" size="icon-sm" aria-label={'Increase ' + label.toLowerCase()}
        onClick={() => change(value + step)} disabled={value === max}><Plus /></Button>
    </div>
    {invalid && <span role="alert" id={id + '-error'}>Enter {min}–{number(max)}{step !== 1 && ' in ¼ hours'}</span>}
  </div>;
}

function Comparison({ bill, monthly }: { bill: Estimate; monthly: boolean }) {
  const rows = comparisonPrices(bill);
  const aws = rows[1];
  const threshold = diskCrossover(bill, aws);
  const { cpu, memory, diskGB, volumeGB } = bill.machine;
  return <div className="till-compare" id="cloud-rates">
    <h3>Same setup for {monthly ? DAYS + ' days' : 'one day'}</h3>
    <p className="till-config">
      <span>{cpu} vCPU · {memory} GiB RAM</span>
      <span>{number(diskGB)} GiB disk · {number(volumeGB)} GB volume</span>
    </p>
    <dl>{rows.map(({ logo, name, total, reason, detail }) =>
      <div key={name}>
        <dt><img src={logo} width="24" height="24" alt="" />
          <span>{name}{detail && <small>{detail}</small>}</span>
        </dt>
        <dd>{total == null ? <small>{reason}</small> : money(total / (monthly ? 1 : DAYS))}</dd>
      </div>)}
    </dl>
    <p>Full CPU use, before plans, credits, network and model fees. <a href="/pricing/#compare">Compare charges</a>.</p>
    <p className="till-threshold">{threshold && threshold > 0 ?
      <>At <b>{number(threshold)} GiB</b> of disk per sandbox or more, EC2 costs less than Tangle on this schedule.</> :
      <>Keep files on a volume between runs. You only pay for sandbox disk while the sandbox runs.</>}</p>
  </div>;
}

export default function Bill({ rates, maxDisk }: Props) {
  const { machine } = workload;
  const [shape, setShape] = useState(machine.name);
  const [sandboxes, setSandboxes] = useState(workload.sandboxes);
  const [hours, setHours] = useState(workload.hours);
  const [disk, setDisk] = useState(machine.diskGB);
  const [volume, setVolume] = useState(machine.volumeGB);
  const [period, setPeriod] = useState<'day' | 'month'>('month');
  const size = shapes.find(s => s.name === shape)!;
  const diskRange = { ...range.diskGB, max: maxDisk };
  const bill = receipt(rates, { ...size, diskGB: disk, volumeGB: volume }, false, sandboxes, hours);
  const { plan, credit } = bill;
  const monthly = period === 'month';
  const link = '/?sandboxes=' + sandboxes + '&hours=' + hours + '&size=' + shape + '&disk=' + disk +
    '&volume=' + volume + '&days=' + (monthly ? DAYS : 1) + '#price-day';
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const count = params.get('sandboxes') ?? params.get('agents') ?? '';
    const time = params.get('hours') ?? '';
    if (!allowed(count, range.sandboxes) || !allowed(time, range.hours)) return;
    setSandboxes(+count);
    setHours(+time);
    setPeriod(params.get('days') === '1' ? 'day' : 'month');
    const preset = shapes.find(s => s.name === params.get('size'));
    if (preset) setShape(preset.name);
    const d = params.get('disk') ?? '';
    const v = params.get('volume') ?? '';
    if (allowed(d, diskRange)) setDisk(+d);
    if (allowed(v, range.volumeGB)) setVolume(+v);
  }, []);
  const useExample = (example: Estimate) => {
    setSandboxes(example.sandboxes);
    setHours(example.hours);
    setShape(machine.name);
    setDisk(example.machine.diskGB);
    setVolume(example.machine.volumeGB);
    setPeriod('month');
  };
  const [cpu, memory, diskLine, minimum, storage] = bill.lines;
  const lines = [cpu, memory, diskLine, storage];
  const netFee = (plan.fee - credit) / (monthly ? 1 : DAYS);
  const feeLabel = plan.fee ? plan.name + ' after credit' : 'Plan fee';
  const totalHours = monthly ? bill.machineHours : bill.dailyHours;
  return <div className="wrap till-layout">
    <div className="till-intro">
      <h2 className="display" id="bill-title">What will your sandboxes cost?</h2>
      <p className="lead">One sandbox can run several agents. Keep big files on a volume for {money(rates.volumeStorage.usdPerGbMonth)} per GB a month, even between runs.</p>
      <div className="till-examples" role="group" aria-label="Try a monthly budget">
        {examples(rates).map(example =>
          <Button variant="outline" key={example.sandboxes} onClick={() => useExample(example)}
            aria-pressed={sandboxes === example.sandboxes && hours === example.hours && shape === machine.name &&
              disk === machine.diskGB && volume === machine.volumeGB} size="lg">
            <strong>{money(example.month)} a month</strong>
            <span>{example.sandboxes} sandboxes · {example.hours} h/day</span>
          </Button>
        )}
      </div>
    </div>
    <Comparison bill={bill} monthly={monthly} />
    <div className="till-register" data-theme="website">
      <svg className="till-wires" aria-hidden="true" viewBox="0 0 500 200" preserveAspectRatio="none">
        {[0, 7, 14, 21, 28].map(n =>
          <Wire key={n} d={'M ' + (430 + n) + ' 200 V 115 Q ' + (430 + n) + ' ' + (42 - n) + ' ' + (490 + n) + ' ' + (42 - n) + ' H 600'}
            variant="bundle" flow={n === 7 ? 'forward' : 'off'} />)}
      </svg>
      <div className="till-slot" aria-hidden="true" />
      <div className="till-slip light" aria-label="Sandbox estimate" role="group">
        <div className="till-mark">
          <span><img src="/images/providers/price/tangle-knot.svg" width="31" height="31" alt="" />Tangle</span>
          <SegmentedControl aria-label="Billing period" size="sm" value={period} onValueChange={setPeriod}
            options={[{ value: 'day', label: '1 day' }, { value: 'month', label: DAYS + ' days' }]} />
          <b className="till-on-paper">{monthly ? DAYS + ' days' : '1 day'}</b>
        </div>
        <div className="till-quantities">
          <Quantity value={sandboxes} label="Sandboxes" bounds={range.sandboxes} change={setSandboxes} />
          <Quantity value={hours} label="Hours per day" bounds={range.hours} change={setHours} />
          <div className="till-machine">
            <span>Machine</span>
            <Select value={shape} onValueChange={setShape}>
              <SelectTrigger size="md" aria-label="Machine size"><SelectValue /></SelectTrigger>
              <SelectContent className="light">{shapes.map(s =>
                <SelectItem key={s.name} value={s.name}>{s.name} · {s.cpu} vCPU · {s.memory} GiB RAM</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <Quantity value={disk} label="Sandbox disk (GiB)" bounds={diskRange} change={setDisk} />
          <Quantity value={volume} label="Volume (GB)" bounds={range.volumeGB} change={setVolume} />
        </div>
        <div className="till-lines">
          {lines.map(line => <div key={line.id}>
            {line.id === 'volume' ? number(volume) + ' GB volume' : line.name}
            <i />{money(line[period])}
          </div>)}
          <div>{minimum.month > 0 ? 'Minimum charge' : feeLabel}<i />{money(minimum[period] + netFee)}</div>
        </div>
        <div className="till-total" aria-live="polite" aria-atomic="true">
          <div>{monthly ? DAYS + ' days' : 'Per day'}
            <small>{number(totalHours)} sandbox {totalHours === 1 ? 'hour' : 'hours'}</small>
          </div>
          <strong data-long={bill[period] >= 1000000 || undefined}>{money(bill[period])}</strong>
        </div>
        <p className="till-fees">{unitPrice(bill.hourly)} per sandbox hour before volume storage and model calls.</p>
        <div className="till-rates">
          <a href="#pricing" data-track="hero-price-basis" data-cta="hero-price-basis">Plans <span aria-hidden="true">↓</span></a>
          <Button type="button" variant="bare" onClick={() => window.print()}><Printer size={15} />Print</Button>
          <ShareLink key={link} href={link} subject="bill" />
        </div>
        <p className="till-print"><a href={link}>Reopen at tangle.tools{link}</a></p>
      </div>
    </div>
  </div>;
}
