import { useId, useState } from 'react';
import { Field, Input, SegmentedControl, Slider, fieldMessageId } from '@tangle-network/ui/primitives';
import { PaintingStage, Wire } from '@tangle-network/ui/story';
import { STANDARD, type Rates } from '../home/price';
import { machines } from '../../data/compute-prices.mjs';
import { receipt } from './estimate.mjs';
import { ComputeBill, ProviderCosts } from './ComputeBill';

type Scale = { label: string; marks: number[]; step: number; scale: 'log' | 'linear'; error: string };
const AGENTS: Scale = {
  label: 'Agents at once', marks: [1, 10, 100, 1000, 10000], step: 1, scale: 'log',
  error: 'Enter a whole number from 1 to 10,000.',
};
const HOURS: Scale = {
  label: 'Hours per day', marks: [0.25, 8, 16, 24], step: 0.25, scale: 'linear',
  error: 'Enter 0.25 to 24 hours in 15-minute increments.',
};
const number = new Intl.NumberFormat('en-US');

// A number field reaches every value between the logarithmic slider's marks.
function useQuantity(setting: Scale, initial: number) {
  const [raw, setRaw] = useState(String(initial));
  const { marks, label, step, scale } = setting;
  const min = marks[0];
  const max = marks[marks.length - 1];
  const value = Number(raw);
  const valid = value >= min && value <= max && Number.isInteger(value / step);
  const id = useId();
  return {
    value: valid ? value : null,
    field: (
      <Field label={label} size="lg" htmlFor={id} error={valid ? undefined : setting.error} aside={
        <Input
          id={id} size="lg" type="number" inputMode={step === 1 ? 'numeric' : 'decimal'} min={min} max={max} step={step}
          value={raw} onChange={(event) => setRaw(event.target.value)} className="est-number"
          aria-invalid={!valid} aria-describedby={valid ? undefined : fieldMessageId(id)}
        />
      }>
        <Slider
          id={id + '-slider'} size="lg" aria-label={label} scale={scale} formatValue={number.format}
          marks={marks.map(n => n >= 1000 ? { value: n, label: n / 1000 + 'k' } : n)}
          min={min} max={max} step={step} value={[valid ? value : min]} onValueChange={([n]) => setRaw(String(n))}
        />
      </Field>
    ),
  };
}

export default function Estimate({ rates }: { rates: Rates }) {
  const agents = useQuantity(AGENTS, 200);
  const hours = useQuantity(HOURS, 24);
  const [cpu, setCpu] = useState(String(STANDARD.cpu));
  const [cores, setCores] = useState<'shared' | 'dedicated'>('shared');
  const machine = machines.find((m) => m.cpu === Number(cpu))!;
  const bill = agents.value !== null && hours.value !== null
    ? receipt(rates, machine, cores === 'dedicated', agents.value, hours.value)
    : null;
  const machineId = useId();
  const coresId = useId();

  return (
    <PaintingStage painting={{ src: '/images/company-switchyard.webp', focus: [68, 56], zoom: 1.2 }}>
      <div className="est">
        <div className="tg-money est-inputs" data-slot="card">
          {agents.field}
          {hours.field}
          <Field label="Machine" size="lg" htmlFor={machineId} aside={
            <span>{machine.memory} GiB RAM</span>
          }>
            <SegmentedControl
              fill value={cpu} onValueChange={setCpu}
              options={machines.map((m) => ({
                value: String(m.cpu),
                label: <span>{m.cpu}<span className="est-unit"> vCPU</span><span className="sr-only">, {m.memory} GiB RAM</span></span>,
              }))}
            />
          </Field>
          <Field label="Cores" size="lg" htmlFor={coresId}>
            <SegmentedControl
              fill value={cores} onValueChange={setCores}
              options={[{ value: 'shared', label: 'Shared' }, { value: 'dedicated', label: 'Dedicated' }]}
            />
          </Field>
        </div>
        <div className="est-cables" aria-hidden="true">
          <svg viewBox="0 0 100 180" preserveAspectRatio="none">
            {[0, 1, 2, 3].map((i) => (
              <Wire key={i} variant="bundle" flow={bill ? 'forward' : 'off'}
                d={`M0 ${12 + 52 * i} C50 ${12 + 52 * i} 48 ${72 + 12 * i} 100 ${72 + 12 * i}`} />
            ))}
          </svg>
        </div>
        <ComputeBill bill={bill} />
        {bill && <ProviderCosts machine={machine} bill={bill} />}
      </div>
    </PaintingStage>
  );
}
