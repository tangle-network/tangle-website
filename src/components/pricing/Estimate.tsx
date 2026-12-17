import { useId, useMemo, useState } from 'react';
import { Input, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, SegmentedControl, Slider } from '@tangle-network/ui/primitives';

// The estimate on /pricing: how many agents run at once, for how many hours a day, on which machine. Every rate arrives
// as a prop, read at build time from the live rate card (and, for E2B, from the page rival-facts.ts records), so nothing
// here is a price of its own. The month is 30 days. The controls are the brand components in their light theme, inside
// the light card. The answer is the expected month, the worst case at the cap you set, the plan it lands on, and one line
// on E2B. A paid plan's fee is also its usage credit, so no month costs less than the fee.

export type Shape = { id: string; label: string; shared: number; dedicated: number; rival: number };
export type PlanFacts = { name: string; fee: number };
type Props = {
  shapes: Shape[];
  /** The plan that runs one sandbox at a time, and the cheapest paid plan, which runs more. */
  single: PlanFacts;
  many: PlanFacts;
  rival: { name: string; src: string };
};

const DAYS = 30;
const rate = (n: number) => `$${n.toFixed(4)}`;
const money = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: n < 100 ? 2 : 0 }).format(n);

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

  const result = useMemo(() => {
    const machineHours = agents * hours * DAYS;
    const usage = machineHours * shape[cores];
    const plan = agents > 1 ? many : single;
    // A paid plan's fee is also its usage credit, so a month costs the larger of the fee and the usage. A cap stops usage
    // at the cap: the worst case is the larger of the fee and the cap, and the expected month never passes it.
    const spent = capped ? Math.min(usage, cap) : usage;
    return {
      plan,
      expected: Math.max(plan.fee, spent),
      worst: capped ? Math.max(plan.fee, cap) : null,
      stopped: capped && usage > cap,
      rival: machineHours * shape.rival,
    };
  }, [agents, hours, shape, cores, single, many, cap, capped]);

  return (
    <div className="est light" data-theme="light">
      <div className="est-inputs">
        <div className="est-field">
          <label id={ids.agents}>Agents at once <output>{agents}</output></label>
          <Slider min={1} max={100} step={1} value={[agents]} onValueChange={([v]) => setAgents(v)} aria-labelledby={ids.agents} />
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
          <label htmlFor={ids.cap}>Monthly cap, in dollars</label>
          <Input id={ids.cap} type="number" inputMode="decimal" min={1} step={1} value={capText} onChange={(e) => setCapText(e.target.value)} placeholder="No cap" />
          <p className="est-rate">Charges past the cap are refused, so the month stops there.</p>
        </div>
      </div>
      <div className="est-out" aria-live="polite">
        <p className="est-total"><b>{money(result.expected)}</b> expected month</p>
        {result.worst !== null && <p className="est-worst"><b>{money(result.worst)}</b> worst case at your cap{result.stopped ? ', which your agents would reach before the month ends' : ''}.</p>}
        <p>{agents > 1 ? `The ${result.plan.name} plan is needed to run more than one at a time.` : `On the ${result.plan.name} plan, which runs 1 sandbox at a time.`}</p>
        <p><a href={rival.src} rel="noopener">{rival.name}</a>'s rates come to {money(result.rival)} for the same machines.</p>
      </div>
    </div>
  );
}
