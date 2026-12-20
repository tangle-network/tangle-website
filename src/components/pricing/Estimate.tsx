import { useEffect, useId, useMemo, useState } from 'react';
import { Button, Field, Input, SegmentedControl, Slider } from '@tangle-network/ui/primitives';
import { PaintingStage, Wire } from '@tangle-network/ui/story';
import { range, shapes, volumes, volumeLimit, workload } from '../../data/sandbox-sizes.mjs';
import { examples, money, number, receipt } from './estimate.mjs';
import { ComputeBill, ProviderCosts } from './ComputeBill';
import '@tangle-network/ui/styles/presentation.css';
import '@tangle-network/ui/styles/story-money.css';
import '@tangle-network/ui/styles/story-run.css';
import './estimate.css';

type Props = {
  rates: Parameters<typeof receipt>[0];
  limits: { cpuCores: number; memoryGB: number; diskGB: number };
  comparison?: boolean;
};
type Bill = ReturnType<typeof receipt>;

function draftFor({ sandboxes, hours, machine }: Bill) {
  return {
    sandboxes: String(sandboxes), hours: String(hours), cpu: String(machine.cpu), memory: String(machine.memory),
    diskGB: String(machine.diskGB), volumeGB: String(machine.volumeGB),
  };
}
type Draft = ReturnType<typeof draftFor>;
type Key = keyof Draft;
const labels: Record<Key, string> = {
  sandboxes: 'Sandboxes at once', hours: 'Hours per day', cpu: 'vCPU', memory: 'RAM (GiB)',
  diskGB: 'Sandbox disk (GiB)', volumeGB: 'Volumes (GB)',
};
const sizes = [...shapes.map(s => s.name), 'Custom'].map(name => ({ value: name, label: name }));

function bounds(limits: Props['limits'], bytesPerGb: number) {
  return {
    sandboxes: range.sandboxes, hours: range.hours,
    volumeGB: { ...range.volumeGB, max: volumeLimit(bytesPerGb) },
    cpu: { ...range.cpu, max: limits.cpuCores }, memory: { ...range.memory, max: limits.memoryGB },
    diskGB: { ...range.diskGB, max: limits.diskGB },
  };
}

function validate(key: Key, raw: string, limits: ReturnType<typeof bounds>, dedicated: boolean) {
  const { min, max, step } = limits[key];
  const value = Number(raw);
  if (!raw || value < min || value > max || !Number.isInteger(value / step)) {
    if (key === 'hours') return `Use ${min} to ${max} hours in quarter hours.`;
    return `${labels[key]} must be a whole number from ${min} to ${number(max)}.`;
  }
  if (key === 'cpu' && dedicated && value % range.dedicatedStep) return 'Choose Shared or enter an even number of vCPUs.';
}

function Cables({ active }: { active: boolean }) {
  return (
    <div className="est-cables" aria-hidden="true">
      <svg viewBox="0 0 100 240" preserveAspectRatio="none">
        {[0, 1, 2, 3].map(i => (
          <Wire key={i} variant="bundle" flow={active ? 'forward' : 'off'}
            d={`M0 ${12 + 72 * i} C54 ${12 + 72 * i} 46 ${96 + 16 * i} 100 ${96 + 16 * i}`} />
        ))}
      </svg>
    </div>
  );
}

// Use the same quote and fixed receipt on /pricing/ or inside a home section.
export default function Estimate({ rates, limits, comparison = true }: Props) {
  const id = useId();
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const presets = useMemo(() => examples(rates), [rates]);
  const [draft, setDraft] = useState(() => draftFor(presets[1]));
  const [shape, setShape] = useState(workload.machine.name);
  const [cores, setCores] = useState<'shared' | 'dedicated'>('shared');
  const dedicated = cores === 'dedicated';
  const ranges = bounds(limits, rates.volumeStorage.bytesPerGb);
  const keys = Object.keys(draft) as Key[];
  const errors = keys.map(key => validate(key, draft[key], ranges, dedicated));
  const error = errors.find(Boolean);
  const { cpu, memory, diskGB, volumeGB } = draft;
  const machine = { cpu: +cpu, memory: +memory, diskGB: +diskGB, volumeGB: +volumeGB };
  const bill = error ? null : receipt(rates, machine, dedicated, +draft.sandboxes, +draft.hours);

  function load(preset: Bill) {
    setDraft(draftFor(preset));
    setShape(workload.machine.name);
    setCores('shared');
  }

  function choose(name: string) {
    setShape(name);
    const preset = shapes.find(item => item.name === name);
    if (preset) setDraft({ ...draft, cpu: String(preset.cpu), memory: String(preset.memory), diskGB: String(preset.diskGB) });
  }

  function update(key: Key, value: string) {
    setDraft({ ...draft, [key]: value });
    if (key === 'cpu' || key === 'memory') setShape('Custom');
  }

  function input(key: Key) {
    const fieldId = id + key;
    const invalid = !!errors[keys.indexOf(key)];
    return (
      <Input id={fieldId} size="lg" type="number" inputMode={key === 'hours' ? 'decimal' : 'numeric'}
        {...ranges[key]} value={draft[key]} onChange={event => update(key, event.target.value)}
        onFocus={event => event.currentTarget.select()} className="est-number"
        aria-invalid={invalid} aria-describedby={invalid ? id + 'note' : undefined} />
    );
  }

  function quantity(key: 'sandboxes' | 'hours') {
    const { min, max, step } = ranges[key];
    const value = Math.max(min, Math.min(max, Number(draft[key]) || min));
    return (
      <Field label={labels[key]} size="lg" htmlFor={id + key} aside={input(key)} className="est-scale">
        <Slider id={id + key + '-slider'} size="lg" aria-label={labels[key]} scale={key === 'sandboxes' ? 'log' : 'linear'}
          min={min} max={max} step={step} value={[value]} formatValue={number}
          onValueChange={([n]) => update(key, String(n))} />
      </Field>
    );
  }

  return (
    <fieldset className="est" disabled={!ready} aria-label="Sandbox estimate">
      <div className="est-intro">
        <h2 id="estimate-title">What will your sandboxes cost?</h2>
        <div className="est-presets" role="group" aria-label="Example months" data-theme="website">
          {presets.map((preset, index) => {
            const example = draftFor(preset);
            const selected = !dedicated && keys.every(k => draft[k] === example[k]);
            return <Button type="button" key={index} variant="bare" onClick={() => load(preset)} aria-pressed={selected}>
              <span className="est-example">
                <strong>{index === 0 ? `What $${number(workload.budget)} buys` : 'Around the clock'}</strong>
                <span>{number(preset.sandboxes)} sandboxes · {preset.hours} h/day</span>
                <b>{money(preset.month)}</b>
              </span>
            </Button>;
          })}
        </div>
      </div>
      <PaintingStage className="est-stage" painting={{ src: '/images/company-switchyard.webp', focus: [68, 56], zoom: 1.2 }}>
        <div className="est-layout">
          <div className="tg-money est-inputs dark" data-theme="website" data-slot="card">
            <div className="est-quantities">
              {quantity('sandboxes')}
              {quantity('hours')}
            </div>
            <Field label="Sandbox size" size="lg" htmlFor={id + 'shape'}>
              <SegmentedControl fill className="est-sizes" value={shape} onValueChange={choose} options={sizes} />
            </Field>
            <Field label="CPU type" size="lg" htmlFor={id + 'cores'}>
              <SegmentedControl fill value={cores} onValueChange={setCores}
                options={[{ value: 'shared', label: 'Shared' }, { value: 'dedicated', label: 'Dedicated' }]} />
            </Field>
            <div className="est-machine">
              <Field label={labels.cpu} size="lg" htmlFor={id + 'cpu'}>{input('cpu')}</Field>
              <Field label={labels.memory} size="lg" htmlFor={id + 'memory'}>{input('memory')}</Field>
            </div>
            <div className="est-storage">
              <Field label={labels.diskGB} size="lg" htmlFor={id + 'diskGB'}>{input('diskGB')}</Field>
              <Field label={labels.volumeGB} size="lg" htmlFor={id + 'volumeGB'}>{input('volumeGB')}</Field>
            </div>
            <p id={id + 'note'} className="est-note" aria-live="polite" data-invalid={!!error}>
              {error ?? `Disk is per sandbox. Enter the GB in unattached volumes (${volumes.count} per account, ${volumes.sizeGiB} GiB each).`}
            </p>
          </div>
          <Cables active={!!bill} />
          <ComputeBill bill={bill} />
        </div>
      </PaintingStage>
      {comparison && <ProviderCosts bill={bill} volumeRate={rates.volumeStorage.usdPerGbMonth} maxDisk={limits.diskGB} />}
    </fieldset>
  );
}
