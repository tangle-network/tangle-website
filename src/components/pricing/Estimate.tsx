import { useId, useState } from 'react';
import { Field, Input, SegmentedControl, Slider, fieldMessageId } from '@tangle-network/ui/primitives';
import { PaintingStage } from '@tangle-network/ui/story';
import { STANDARD, hourExact } from '../home/price';
import { DAYS, estimate, money } from './estimate.mjs';

type Shape = { id: string; cpu: number; memory: number; shared: number; dedicated: number; rival: number };
type Scale = { label: string; marks: number[]; step: number; scale: 'log' | 'linear'; error: string };
const AGENTS: Scale = {
  label: 'Agents at once', marks: [1, 10, 100, 1000], step: 1, scale: 'log',
  error: 'Enter a whole number from 1 to 1,000.',
};
const HOURS: Scale = {
  label: 'Hours a day, each', marks: [0.25, 8, 16, 24], step: 0.25, scale: 'linear',
  error: 'Use quarter hours from 0.25 to 24.',
};
const number = new Intl.NumberFormat('en-US');

// Keep partial edits out of the bill. The input can reach values between a logarithmic slider's stops.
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
      <Field label={label} htmlFor={id} error={valid ? undefined : setting.error} aside={
        <Input
          id={id} type="number" inputMode={step === 1 ? 'numeric' : 'decimal'} min={min} max={max} step={step}
          value={raw} onChange={(event) => setRaw(event.target.value)} className="est-number"
          aria-invalid={!valid} aria-describedby={valid ? undefined : fieldMessageId(id)}
        />
      }>
        <Slider
          id={id + '-slider'} aria-label={label} scale={scale} marks={marks} formatValue={number.format}
          min={min} max={max} step={step} value={[valid ? value : min]} onValueChange={([n]) => setRaw(String(n))}
        />
      </Field>
    ),
  };
}

export default function Estimate({ shapes }: { shapes: Shape[] }) {
  const agents = useQuantity(AGENTS, 10);
  const hours = useQuantity(HOURS, 4);
  const [machine, setMachine] = useState(shapes.find((s) => s.cpu === STANDARD.cpu)?.id ?? shapes[0].id);
  const [cores, setCores] = useState<'shared' | 'dedicated'>('shared');
  const shape = shapes.find((s) => s.id === machine) ?? shapes[0];
  const hourly = shape[cores];
  const result = agents.value !== null && hours.value !== null
    ? estimate({ agents: agents.value, hours: hours.value, hourly })
    : null;
  const machineId = useId();
  const coresId = useId();

  return (
    <PaintingStage painting={{ src: '/images/company-switchyard.webp', focus: [70, 55], zoom: 1.7 }}>
      <div className="tg-money est" data-slot="card">
        <div className="est-summary">
          <p className="est-total" aria-live="polite" aria-atomic="true">
            <b>{result ? money(result.month) : '—'}</b>
            <span>{result ? 'a month on ' + result.plan.name : 'Enter your agents and hours'}</span>
          </p>
          <p className="est-rate">Billed at <b>{hourExact(hourly)}</b> an hour, <span className="whitespace-nowrap">by the second.</span></p>
        </div>
        <div className="est-inputs">
          {agents.field}
          {hours.field}
          <Field label="Machine" htmlFor={machineId} aside={
            <span className="tracking-tight">{shape.memory}&#8239;GB RAM · {STANDARD.diskGB}&#8239;GB disk</span>
          }>
            <SegmentedControl
              fill value={machine} onValueChange={setMachine}
              options={shapes.map((s) => ({
                value: s.id,
                label: <span>{s.cpu} <span className="whitespace-nowrap">vCPU</span><span className="sr-only">, {s.memory} GB RAM</span></span>,
              }))}
            />
          </Field>
          <Field label="Cores" htmlFor={coresId}>
            <SegmentedControl
              fill value={cores} onValueChange={setCores}
              options={[{ value: 'shared', label: 'Shared' }, { value: 'dedicated', label: 'Dedicated' }]}
            />
          </Field>
        </div>
        <div className="est-details">
          {result && (
            <dl>
              <div><dt>Machine hours in {DAYS} days</dt><dd>{number.format(result.machineHours)}</dd></div>
              {result.plan.fee > 0 && (
                <>
                  <div><dt>{result.plan.name} fee</dt><dd>{money(result.plan.fee)}</dd></div>
                  <div><dt>Usage credit</dt><dd>−{money(result.credit)}</dd></div>
                </>
              )}
            </dl>
          )}
          {cores === 'shared' && (
            <p className="est-rival">
              <span className="tg-mark" data-size="sm"><img src="/images/providers/price/e2b.svg" alt="" /></span>
              E2B CPU and RAM <b>{hourExact(shape.rival)}/hr</b>
            </p>
          )}
          <a className="est-cap" href="#cap">Set a spending cap <span aria-hidden="true">↓</span></a>
        </div>
      </div>
    </PaintingStage>
  );
}
