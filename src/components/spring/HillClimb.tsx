import { useState } from 'react';
import { Lines } from '@tangle-network/charts/react';
import '@tangle-network/charts/react/live.css';
import type { Measurements } from '../../data/hill-climb';

const colors = ['#5941ce', '#b64e13', '#137259', '#b92e78', '#284caf', '#723193'];
function names(items: Measurements['tasks']) {
  return new Map(items.map(item => typeof item === 'string' ? [item, item] : [item.id, item.label ?? item.name ?? item.title ?? item.id]));
}

export default function HillClimb({ data }: { data: Measurements }) {
  const tasks = names(data.tasks);
  const agents = names(data.agents);
  const [task, setTask] = useState(data.runs[0].task);
  const runs = data.runs.filter(run => run.task === task);
  const ids = [...new Set(runs.map(run => run.agent))];
  const [chosen, setChosen] = useState(ids.slice(0, colors.length));
  const series = chosen.map((id, i) => ({
    name: agents.get(id) ?? id,
    points: runs.filter(run => run.agent === id).map(run => [run.round, run.score] as [number, number]).sort((a, b) => a[0] - b[0]),
    label: (round: number) => 'Round ' + round, color: colors[i], marker: 'circle' as const,
  }));
  return <figure className="hill" data-theme="light" aria-label="Score by round">
    <figcaption>{tasks.size > 1 ? <select aria-label="Task" value={task} onChange={e => {
      const next = e.target.value;
      setTask(next);
      setChosen([...new Set(data.runs.filter(run => run.task === next).map(run => run.agent))].slice(0, colors.length));
    }}>{[...tasks].map(([id, title]) => <option key={id} value={id}>{title}</option>)}</select> : tasks.get(task) ?? task}</figcaption>
    <div className="sp-key">{ids.map(id => {
      const index = chosen.indexOf(id);
      const label = <><i style={{ backgroundColor: colors[index] }} />{agents.get(id) ?? id}</>;
      return ids.length === 1 ? <span key={id}>{label}</span> : <button key={id} aria-pressed={index >= 0} onClick={() => {
        if (index < 0) setChosen([...chosen, id].slice(-colors.length));
        else if (chosen.length > 1) setChosen(chosen.filter(value => value !== id));
      }}>{label}</button>;
    })}</div>
    <div>Score</div>
    <Lines series={series} rows={6} axis={String} />
    <div>Round</div>
  </figure>;
}
