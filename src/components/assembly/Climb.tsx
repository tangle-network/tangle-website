import { useState } from 'react';
import { Lines } from '@tangle-network/charts/react';
import '@tangle-network/charts/react/live.css';
import { Button, Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@tangle-network/ui/primitives';
import { ChevronLeft, ChevronRight, ChevronDown } from 'lucide-react';
import { Rail } from './Circuit';
import type { Harness } from '../../data/harnesses';

type Task = string | { id: string; label?: string; name?: string; title?: string };
type Agent = string | { id: string; name?: string; model?: string; harness?: string };
type Run = { task: string; agent: string; round: number; score: number; cost_usd?: number };
type BenchmarkData = { tasks: Task[]; agents: Agent[]; runs: Run[]; measured: string; source: string };
type Point = [number, number];

// Consecutive observations for seed 7 in opencode-toast.cast. OpenCode elided
// later rounds. Never interpolate from these into the separate bug-fix data.
const toast: Point[] = [[1, 6.76], [2, 14.92], [3, 21.02], [4, 35.84], [5, 59.11], [6, 80.62], [7, 95.19]];

const label = (items: Task[], id: string) => {
  const item = items.find(entry => typeof entry !== 'string' && entry.id === id);
  return item && typeof item !== 'string' ? item.name ?? item.title ?? item.label ?? id : id;
};
const colors = ['var(--btn-primary-bg)', 'var(--green-10)', 'var(--amber-11)', 'var(--red-10)'];
const compare = '/examples/?example=evals/compare-harnesses#quickstart-title';

function Picker({ ids, selected, pick, items, name }: {
  ids: string[]; selected: string; pick: (id: string) => void; items: Task[]; name: string;
}) {
  const [open, setOpen] = useState(false);
  const index = ids.indexOf(selected);
  const title = label(items, selected);
  if (ids.length <= 1) return <strong>{title}</strong>;
  if (ids.length > 4) return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" aria-label={name + ', ' + title}>{title}<ChevronDown aria-hidden="true" /></Button>
      </DialogTrigger>
      <DialogContent className="al-options" data-theme="light" aria-describedby={undefined}>
        <DialogHeader><DialogTitle>{name}</DialogTitle></DialogHeader>
        {ids.map(id => <Button variant={selected === id ? 'secondary' : 'ghost'} key={id} aria-pressed={selected === id}
          onClick={() => { pick(id); setOpen(false); }}>{label(items, id)}</Button>)}
      </DialogContent>
    </Dialog>
  );
  return (
    <div className="al-picker" role="group" aria-label={name}>
      <Button variant="outline" size="icon" aria-label={'Previous ' + name.toLowerCase()}
        onClick={() => pick(ids[(index + ids.length - 1) % ids.length])}><ChevronLeft aria-hidden="true" /></Button>
      <b aria-live="polite">{title}</b>
      <Button variant="outline" size="icon" aria-label={'Next ' + name.toLowerCase()}
        onClick={() => pick(ids[(index + 1) % ids.length])}><ChevronRight aria-hidden="true" /></Button>
    </div>
  );
}

function Plot({ curves, fallback }: { curves: { name: string; points: Point[] }[]; fallback: boolean }) {
  const values = curves.flatMap(s => s.points.map(p => p[1]));
  const low = Math.min(...values, 0);
  const high = Math.max(...values, fallback ? 100 : 0);
  const ticks = [...new Set([low, (low + high) / 2, high])].map(value => ({ value, label: String(Number(value.toPrecision(4))) }));
  const series = curves.map(({ name, points }, i) => ({
    name, label: (round: number) => 'Round ' + round, points, color: colors[i], marker: 'circle' as const,
  }));
  return <>
    <div className="al-axis">{fallback ? 'Toast score' : 'Score'}</div>
    <Lines series={series} rows={12} axis={String} ticks={ticks} />
    <div className="al-axis">Round</div>
    <div className="al-legend">{series.map(s => <span key={s.name} style={{ color: s.color }}>{s.name}</span>)}</div>
  </>;
}

export default function Climb({ data, harnesses }: { data: BenchmarkData; harnesses: Harness[] }) {
  const { tasks, agents, runs } = data;
  const ids = [...new Set(runs.map(r => r.task))];
  const [task, pickTask] = useState(ids[0]);
  const [selected, pickAgent] = useState('');
  const rows = runs.filter(r => r.task === task && Number.isFinite(r.score));
  const agentIds = [...new Set(rows.map(r => r.agent))];
  const logo = (id: string) => harnesses.find(h => h.id === id)?.logo;
  const series = agentIds.map(id => ({
    id, name: label(agents, id),
    points: rows.filter(r => r.agent === id).sort((a, b) => a.round - b.round).map(r => [r.round, r.score] as Point),
  }));
  const curves = series.filter(s => new Set(s.points.map(point => point[0])).size > 1);
  const current = curves.find(curve => curve.id === selected) ?? curves[0];
  const single = curves.length === 0;
  const many = curves.length > colors.length;
  return (
    <article className="al-watch" id="benchmark" data-station="" aria-labelledby="hill-title">
      <div className="al-explain" data-theme="light">
        <Rail right />
        <h2 className="display" id="hill-title">Benchmark your agents.</h2>
        <p>{single
          ? 'Hold the model fixed. Give each coding agent the same bug in its own sandbox and compare what each prompt costs.'
          : 'Give each agent its own sandbox. Send the score back after each round so it can try again.'}</p>
        <div className="al-comparison">
          <Picker ids={ids} selected={task} pick={pickTask} items={tasks} name="Benchmark task" />
          {single && <ul aria-live="polite">{rows.map(row => (
            <li key={row.agent}>
              {logo(row.agent) && <img src={logo(row.agent)} alt="" width="26" height="26" />}
              <b>{label(agents, row.agent)}</b>
              <span>{row.score === 1 ? 'Fixed' : row.score === 0 ? 'Unfixed' : row.score}</span>
              {row.cost_usd != null && <strong>{(row.cost_usd * 100).toFixed(2)}¢</strong>}
            </li>
          ))}</ul>}
          <a className="quiet" href={compare}>Open the benchmark code <span aria-hidden="true">→</span></a>
        </div>
      </div>
      <figure className="al-plot" data-theme="light" aria-label={single ? 'Toast score by round' : 'Score by round'}>
        <figcaption>
          <strong>{single ? 'Hill climb' : label(tasks, task)}</strong>
          {single && <span><img src={logo('opencode')} alt="" width="24" height="24" />OpenCode</span>}
          {many && <Picker ids={curves.map(curve => curve.id)} selected={current.id} pick={pickAgent} items={agents} name="Agent" />}
        </figcaption>
        {single && <p>Build a toaster simulator. Adjust the settings each round to make the perfect toast.</p>}
        <Plot curves={single ? [{ name: 'OpenCode', points: toast }] :
          many ? [current] : curves} fallback={single} />
        {single && <a className="quiet" href="/?watch=opencode#watch">Watch OpenCode work <span aria-hidden="true">↗</span></a>}
      </figure>
    </article>
  );
}
