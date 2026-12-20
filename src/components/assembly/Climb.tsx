import { useState } from 'react';
import { Lines } from '@tangle-network/charts/react';
import '@tangle-network/charts/react/live.css';
import type { Harness } from '../../data/harnesses';

type Item = string | { id: string; label?: string; name?: string; title?: string };
export type BenchmarkData = {
  tasks: Item[];
  agents: Item[];
  runs: { task: string; agent: string; round: number; score: number }[];
  measured: string;
  source: string;
};

// opencode-toast.cast, seed 7. The terminal skips the rows after round seven.
const scores = [6.76, 14.92, 21.02, 35.84, 59.11, 80.62, 95.19];
const toast = {
  tasks: [{ id: 'toast', name: 'Make the perfect toast' }],
  agents: ['opencode'],
  runs: scores.map((score, i) => ({ task: 'toast', agent: 'opencode', round: i + 1, score })),
};
const label = (items: Item[], id: string) => {
  const item = items.find(entry => typeof entry !== 'string' && entry.id === id);
  return item && typeof item !== 'string' ? item.name ?? item.title ?? item.label ?? id : id;
};
const colors = ['#5753cb', '#ce5f25', '#008465', '#953e81', '#317798', '#5b7125'];

export default function Climb({ data, harnesses }: { data: BenchmarkData | null; harnesses: Harness[] }) {
  const { tasks, agents, runs } = data ?? toast;
  const taskIds = [...new Set(runs.map(r => r.task))];
  const [task, pickTask] = useState(taskIds[0]);
  const [selected, pickAgent] = useState('');
  const rows = runs.filter(r => r.task === task);
  const agentIds = [...new Set(rows.map(r => r.agent))];
  const current = agentIds.includes(selected) ? selected : agentIds[0];
  const resolveAgent = (id: string) => harnesses.find(h => h.id === id);
  const name = (id: string) => resolveAgent(id)?.name ?? label(agents, id);
  const values = rows.map(r => r.score);
  const min = Math.min(...values, 0);
  const max = Math.max(...values, data ? 0 : 100);
  const ticks = [...new Set([min, (min + max) / 2, max])].map(value => ({ value, label: String(Number(value.toPrecision(4))) }));
  const series = agentIds.map((id, index) => ({
    name: name(id), label: (round: number) => 'Round ' + round,
    points: rows.filter(r => r.agent === id).sort((a, b) => a.round - b.round).map(r => [r.round, r.score] as [number, number]),
    color: agentIds.length > colors.length ? id === current ? colors[0] : '#b4b6ca' : colors[index],
    marker: 'circle' as const,
  }));
  return <figure className="al-plot" data-theme="light">
    <figcaption>
      {taskIds.length > 1 ? <select aria-label="Task" value={task} onChange={e => pickTask(e.target.value)}>
        {taskIds.map(id => <option key={id} value={id}>{label(tasks, id)}</option>)}
      </select> : <strong>{label(tasks, task)}</strong>}
      {agentIds.length > 1 ? <select aria-label="Agent" value={current} onChange={e => pickAgent(e.target.value)}>
        {agentIds.map(id => <option key={id} value={id}>{name(id)}</option>)}
      </select> : <span><img src={resolveAgent(current)?.logo} alt="" width="24" height="24" />{name(current)}</span>}
    </figcaption>
    <div className="al-axis">{data ? 'Score' : 'Toast score'}</div>
    <Lines series={series} rows={6} axis={String} ticks={ticks} />
    <div className="al-axis">Round</div>
    {data ? <div className="al-legend">
      {series.filter((_, i) => agentIds.length <= colors.length || current === agentIds[i]).map(s =>
        <span key={s.name} style={{color: s.color}}>{s.name}</span>)}
    </div> : <a className="quiet" href="/?watch=opencode#watch">Open the terminal <span aria-hidden="true">↗</span></a>}
  </figure>;
}
