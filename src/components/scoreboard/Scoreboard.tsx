import { useState } from 'react';
import { Button } from '@tangle-network/ui/primitives';
import { Lines } from '@tangle-network/charts/react';
import { ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react';
import type { Task } from '../../data/scoreboard';
import Connections from './Connections';
import '@tangle-network/charts/react/live.css';
import './scoreboard.css';

const colors = ['var(--trace-one)', 'var(--trace-two)', 'var(--chart-category-3)', 'var(--chart-category-4)', 'var(--chart-category-5)'];
const color = (index: number) => colors[index % colors.length];

function Plot({ task }: { task: Task }) {
  const parser = task.metric === 'Speedup';
  const seeds = task.metric === 'Toast score';
  const rounds = [...new Set(task.tracks.flatMap(track => track.points.map(([at]) => at)))].sort((a, b) => a - b);
  const [step, setStep] = useState(rounds.length - 1);
  const round = rounds[step];
  const format = (score: number) => parser ? score.toFixed(1) + '×' : seeds ? score.toFixed(2) : String(score);
  const label = (at: number) => parser ? (at < .5 ? 'Before' : 'After') : 'Round ' + Math.round(at);
  const ticks = seeds ? [0, 25, 50, 75, 100] : parser ? [0, 2, 4, 6] : undefined;

  return (
    <div className="readout" data-theme="website" data-socket="plot">
      <div className="dials" aria-live="polite" aria-atomic="true">
        {task.tracks.map((track, i) => {
          const point = track.points.find(([at]) => at === round);
          return <div className="dial" key={track.name} style={{ color: color(i) }}>
            <div className="trace-label">
              <i aria-hidden="true" />
              {!seeds && <img src={track.logo} width={24} height={24} alt="" />}
              <span>{track.name}</span>
            </div>
            <strong>{point ? format(point[1]) : '—'}</strong>
          </div>;
        })}
        {rounds.length > 1 && <div className="rounds">
          <Button variant="outline" size="icon-sm" aria-label={parser ? 'Before the change' : 'Previous round'}
            disabled={step === 0} onClick={() => setStep(step - 1)}><ChevronLeft /></Button>
          <output>{label(round)}</output>
          <Button variant="outline" size="icon-sm" aria-label={parser ? 'After the change' : 'Next round'}
            disabled={step === rounds.length - 1} onClick={() => setStep(step + 1)}><ChevronRight /></Button>
        </div>}
      </div>
      <figure className="chart-paper" aria-label={task.title}>
        <figcaption>{task.metric}</figcaption>
        <Lines series={task.tracks.map((track, i) => ({
          name: track.name, points: track.points, marker: i % 2 === 0 ? 'circle' : 'diamond',
          color: color(i), label: (at: number) => track.name + ' · ' + label(at),
          highlight: (at: number) => at === round,
        }))} format={format} rows={14} axis={n => parser ? n === .5 ? '' : label(n) : Number.isInteger(n) ? label(n) : ''}
          ticks={ticks?.map(value => ({ value, label: parser ? value + '×' : String(value) }))} />
      </figure>
      <div className="score-action">
        <Button asChild variant="outline"><a href={task.href} data-cta="inspect-benchmark">{task.action} <ArrowUpRight /></a></Button>
      </div>
    </div>
  );
}

export default function Scoreboard({ tasks }: { tasks: Task[] }) {
  const [id, setId] = useState(tasks[0].id);
  const active = tasks.find(task => task.id === id)!;
  return (
    <div className="scoreboard" id="benchmark">
      <Connections active={id} onPick={setId} />
      <div className="tickets" role="group" aria-label="Choose a task">
        {tasks.map(task => (
          <Button variant="bare" type="button" key={task.id} className="ticket" data-socket={task.id}
            aria-pressed={task === active} onClick={() => setId(task.id)}>
            <span className="ticket-marks">
              {task.agents.map(({ name, logo }) => <img key={name} src={logo} width={32} height={32} alt={name} />)}
              <span>{task.agents.map(agent => agent.name).join(' + ')}</span>
            </span>
            <strong>{task.title}</strong>
            {task.prompt && <span className="ticket-brief">{task.prompt}</span>}
          </Button>
        ))}
      </div>
      <Plot key={id} task={active} />
    </div>
  );
}
