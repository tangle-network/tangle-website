import { useMemo, useState } from 'react';
import { Button, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@tangle-network/ui/primitives';
import { ArrowDown, ChevronLeft, ChevronRight } from 'lucide-react';
import type { Task, Track } from '../../data/scoreboard';
import Connections from './Connections';
import Trace, { traceColor } from './Trace';
import './scoreboard.css';

function PickTrack({ options, value, change, index }: {
  options: Track[]; value: Track; change: (name: string) => void; index: number;
}) {
  return <Select value={value.name} onValueChange={change}>
    <SelectTrigger aria-label={'Agent ' + (index + 1)}><SelectValue /></SelectTrigger>
    <SelectContent>{options.map(({ name, logo }) => (
      <SelectItem key={name} value={name}>
        <img src={logo} width={20} height={20} alt="" />{name}
      </SelectItem>
    ))}</SelectContent>
  </Select>;
}

function Plot({ task }: { task: Task }) {
  const parser = task.metric === 'Speedup';
  const toast = task.metric === 'Toast score';
  const [tracks, setTracks] = useState(() => task.tracks.slice(0, 2));
  const rounds = useMemo(() =>
    [...new Set(tracks.flatMap(track => track.points.map(([at]) => at)))].sort((a, b) => a - b), [tracks]);
  const [step, setStep] = useState<number>();
  const position = step ?? rounds.length - 1;
  const round = rounds[position];
  const format = (score: number) => parser ? score.toFixed(1) + '×' : toast ? score.toFixed(2) : String(score);
  const label = (at: number) => parser ? (at === 0 ? 'Before' : 'After') : 'Round ' + at;
  const compare = (name: string, at: number) => {
    setStep(undefined);
    setTracks(tracks.map((track, i) => i === at ? task.tracks.find(t => t.name === name)! : track));
  };
  return (
    <div className="readout" data-theme="website" data-socket="plot">
      <div className="dials">
        {tracks.map((track, i) => {
          const point = track.points.find(([at]) => at === round);
          const slice = track.slices?.[round];
          return <div className="dial" key={track.name} style={{ color: traceColor(i) }}>
            <div className="trace-label">
              <i aria-hidden="true" />
              {task.tracks.length > 2 ?
                <PickTrack options={task.tracks.filter(t => t !== tracks[1 - i])} value={track}
                  change={name => compare(name, i)} index={i} /> :
                <>{!toast && <img src={track.logo} width={22} height={22} alt="" />}<span>{track.name}</span></>}
            </div>
            <strong>{point ? format(point[1]) : '—'}</strong>
            {slice && <span className="slice">{slice.color} · {slice.heat} °C</span>}
            {parser && track.stopped && round === 1 && <span className="slice">Stopped</span>}
          </div>;
        })}
        {rounds.length > 1 && <div className="rounds">
          <Button variant="outline" size="icon" aria-label={parser ? 'Before the change' : 'Previous round'}
            disabled={position === 0} onClick={() => setStep(position - 1)}><ChevronLeft /></Button>
          <output>{label(round)}</output>
          <Button variant="outline" size="icon" aria-label={parser ? 'After the change' : 'Next round'}
            disabled={position === rounds.length - 1} onClick={() => setStep(position + 1)}><ChevronRight /></Button>
        </div>}
      </div>
      <figure className="chart-paper" aria-label={task.title}>
        <figcaption>{task.metric}</figcaption>
        <Trace tracks={tracks} metric={task.metric} rounds={rounds} label={label} format={format} step={position} choose={setStep} />
      </figure>
      <div className="score-action">
        {task.sandbox && <span>{task.sandbox}</span>}
        <Button asChild variant="outline"><a href={task.href} data-cta="inspect-benchmark">{task.action} <ArrowDown /></a></Button>
      </div>
    </div>
  );
}

function Ticket({ task }: { task: Task }) {
  const parser = task.metric === 'Speedup';
  return <>
    <span className="ticket-marks">
      {task.agents.slice(0, 3).map(({ name, logo }) => <img key={name} src={logo} width={32} height={32} alt="" />)}
      <span>{task.agents.length > 2 ? task.agents.length + ' coding agents' : task.agents.map(agent => agent.name).join(' + ')}</span>
    </span>
    <strong>{task.title}</strong>
    {parser ? <span className="rivals">
      {task.tracks.map(track => <span key={track.name}>
        <img src={track.logo} alt="" width={26} height={26} />
        {track.name}
        <b>{track.stopped ? 'Stopped' : track.points.at(-1)![1] + '× faster'}</b>
      </span>)}
    </span> : task.prompt && <span className="ticket-brief">{task.prompt}</span>}
  </>;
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
            <Ticket task={task} />
          </Button>
        ))}
      </div>
      <Plot key={id} task={active} />
    </div>
  );
}
