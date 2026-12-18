import { useId, useMemo, useState } from 'react';
import { estimate, money, rivalLine } from './estimate.mjs';
import { Input, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, SegmentedControl, Slider } from '@tangle-network/ui/primitives';

// The estimate on /pricing: how many agents run at once, for how many hours a day, on which machine. Every rate arrives
// as a prop, read at build time from the live rate card (and, for E2B, from the page rival-facts.ts records), so nothing
// here is a price of its own. The month is 30 days. The controls are the brand components in their light theme, inside
// the light card. The answer is the expected month, the worst case at the cap you set, the plan it lands on, and one line
// on E2B. A paid plan's fee is also its usage credit, so no month costs less than the fee. When a cap stops usage, the last line
// sets the uncapped month beside E2B's, so both prices are for the same work. The sums are in estimate.mjs, which a test runs.

export type Shape = { id: string; label: string; shared: number; dedicated: number; rival: number };
export type PlanFacts = { name: string; fee: number; atOnce: number | null };
type Props = {
  shapes: Shape[];
  /** The $0 plan, which runs up to `atOnce` sandboxes at a time, and the cheapest paid plan, which runs more. */
  single: PlanFacts;
  many: PlanFacts;
  rival: { name: string; src: string };
};

const rate = (n: number) => `$${n.toFixed(4)}`;

export default function Estimate({ shapes, single, many, rival }: Props) {
  const [agents, setAgents] = useState(10);
  const [hours, setHours] = useState(4);
  const [shapeId, setShapeId] = useState(shapes[1]?.id ?? shapes[0].id);
  const [cores, setCores] = useState<'shared' | 'dedicated'>('shared');
  const [capText, setCapText] = useState('200');
  const ids = { agents: useId(), hours: useId(), shape: useId(), cores: useId(), cap: useId() };
  const shape = shapes.find((s) => s.id === shapeId) ?? shapes[0];

  const cap = Number(capText);
  const capped = capText.trim() !== '' && Number.isFinite(cap) && cap > 0;

  const result = useMemo(
    () => estimate({ agents, hours, shape, cores, cap: capped ? cap : null, single, many }),
    [agents, hours, shape, cores, single, many, cap, capped],
  );
  const [beforeRival, afterRival] = rivalLine(result);

  return (
    <div className="est light" data-theme="light">
      <div className="est-inputs">
        <div className="est-field">
          <label id={ids.agents}>Agents at once <output>{agents}</output></label>
          <Slider min={1} max={200} step={1} value={[agents]} onValueChange={([v]) => setAgents(v)} aria-labelledby={ids.agents} />
        </div>
        <div className="est-field">
          <label id={ids.hours}>Hours a day, each <output>{hours}</output></label>
          <Slider min={1} max={24} step={1} value={[hours]} onValueChange={([v]) => setHours(v)} aria-labelledby={ids.hours} />
        </div>
        <div className="est-field">
          <label id={ids.shape}>Machine</label>
          <Select value={shapeId} onValueChange={setShapeId}>
            <SelectTrigger size="lg" aria-labelledby={ids.shape}><SelectValue /></SelectTrigger>
            <SelectContent className="light" data-theme="light">{shapes.map((s) => <SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>)}</SelectContent>
          </Select>
          <p className="est-rate">Billed at <b>{rate(shape[cores])}</b> an hour, by the second.</p>
        </div>
        <div className="est-field">
          <label id={ids.cores}>Cores</label>
          <SegmentedControl
            aria-labelledby={ids.cores}
            value={cores}
            onValueChange={setCores}
            options={[{ value: 'shared', label: 'Shared' }, { value: 'dedicated', label: 'Dedicated' }]}
          />
        </div>
        <div className="est-field">
          <label htmlFor={ids.cap}>Monthly usage cap, in dollars</label>
          <Input id={ids.cap} type="number" inputMode="decimal" min={1} step={1} value={capText} onChange={(e) => setCapText(e.target.value)} placeholder="No cap" />
          <p className="est-rate">{result.plan.fee > 0 ? "The plan fee includes the same amount in usage credit." : "Leave blank for no limit."}</p>
        </div>
      </div>
      <div className="est-out" aria-live="polite">
        <p className="est-total"><b>{money(result.expected)}</b> a month</p>
        {result.worst !== null && (
          <p className="est-worst">
            {cap < result.plan.fee
              ? <>Your <b>{money(cap)}</b> usage cap is below the {money(result.plan.fee)} {result.plan.name} fee. The fee still applies.</>
              : <>Monthly usage cap <b>{money(result.worst)}</b>.</>}
            {result.stopped && ' Your agents would hit the cap before the month ends.'}
          </p>
        )}
        <p>{result.plan === single
          ? `${single.name} covers ${single.atOnce === null ? 'this many' : `up to ${single.atOnce}`} sandboxes at once.`
          : `Above ${single.atOnce} sandboxes at once, the estimate includes the ${result.plan.name} fee.`}</p>
        <p>{beforeRival}<a href={rival.src} rel="noopener">{rival.name}</a>{afterRival}</p>
      </div>
    </div>
  );
}
