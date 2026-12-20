import { useId, useMemo, useState } from 'react';
import { PaintingStage } from '@tangle-network/ui/story';
import { SegmentedControl, Slider } from '@tangle-network/ui/primitives';
import { estimate, money } from './estimate.mjs';

// The estimate on /pricing: how many agents run at once, for how many hours a day, on which machine and which cores, and
// what that whole month costs. Every rate arrives as a prop, read at build time from the live rate card (and, for E2B,
// from e2b-bill.mjs), so nothing here is a price of its own. The month is 30 days. The card is dark over the blurred
// Switchyard, as the home page's bills are. There is no cap field: the reader sees the full month, and the spending cap
// has its own section below, one quiet link away. The sums are in estimate.mjs, which a test runs.

export type Shape = { id: string; cpu: number; memory: number; shared: number; dedicated: number; rival: number };
export type PlanFacts = { name: string; fee: number; atOnce: number | null };
type Props = {
  shapes: Shape[];
  /** The $0 plan, which runs up to `atOnce` sandboxes at a time, and the cheapest paid plan, which runs more. */
  single: PlanFacts;
  many: PlanFacts;
  /** The provider the same machine hours are priced on, with its mark. */
  rival: { name: string; logo: string };
};

const rate = (n: number) => `$${n.toFixed(4)}`;
const AGENT_MARKS = [1, 10, 100, 1000];
const HOUR_MARKS = [1, 8, 16, 24];

export default function Estimate({ shapes, single, many, rival }: Props) {
  const [agents, setAgents] = useState(10);
  const [hours, setHours] = useState(8);
  const [shapeId, setShapeId] = useState(shapes[1]?.id ?? shapes[0].id);
  const [cores, setCores] = useState<'shared' | 'dedicated'>('shared');
  const ids = { agents: useId(), hours: useId(), shape: useId(), cores: useId() };
  const shape = shapes.find((s) => s.id === shapeId) ?? shapes[0];

  const result = useMemo(() => estimate({ agents, hours, shape, cores, single, many }), [agents, hours, shape, cores, single, many]);
  const paid = result.plan.fee > 0;

  return (
    <PaintingStage painting={{ src: '/images/company-switchyard.webp', focus: [70, 55], zoom: 1.7 }}>
      <div className="tg-money est">
        <div className="est-inputs">
          <div className="est-field">
            <label id={ids.agents}>Agents at once <output>{agents.toLocaleString('en-US')}</output></label>
            <Slider
              min={1} max={1000} step={1} scale="log" marks={AGENT_MARKS} formatValue={(v) => v.toLocaleString('en-US')}
              value={[agents]} onValueChange={([v]) => setAgents(v)} aria-labelledby={ids.agents}
            />
          </div>
          <div className="est-field">
            <label id={ids.hours}>Hours a day, each <output>{hours}</output></label>
            <Slider min={1} max={24} step={1} marks={HOUR_MARKS} value={[hours]} onValueChange={([v]) => setHours(v)} aria-labelledby={ids.hours} />
          </div>
          <div className="est-field">
            <label id={ids.shape}>Machine</label>
            <SegmentedControl
              fill
              aria-labelledby={ids.shape}
              value={shapeId}
              onValueChange={setShapeId}
              options={shapes.map((s) => ({ value: s.id, label: <span className="est-shape"><b>{s.cpu} vCPU</b><small>{s.memory} GB</small></span> }))}
            />
          </div>
          <div className="est-field">
            <label id={ids.cores}>Cores</label>
            <SegmentedControl
              fill
              aria-labelledby={ids.cores}
              value={cores}
              onValueChange={setCores}
              options={[{ value: 'shared', label: 'Shared' }, { value: 'dedicated', label: 'Dedicated' }]}
            />
          </div>
        </div>
        <div className="est-out" aria-live="polite">
          <p className="est-total"><b>{money(result.month)}</b><span>a month on {result.plan.name}</span></p>
          <p className="est-rate">Billed at <b>{rate(shape[cores])}</b> an hour, by the second.</p>
          {paid && <p className="est-fee">Includes the {money(result.plan.fee)} {result.plan.name} fee, spent as usage.</p>}
          {cores === 'shared' && (
            <p className="est-rival">
              <span className="tg-mark" data-size="sm"><img src={rival.logo} alt="" /></span>
              <span>Same hours on {rival.name}</span>
              <b>{money(result.rival)}</b>
            </p>
          )}
          <a className="est-cap" href="#cap">Set a spending cap <span aria-hidden="true">↓</span></a>
        </div>
      </div>
    </PaintingStage>
  );
}
