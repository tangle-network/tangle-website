import { useMemo, useState } from 'react';
import { Button, SegmentedControl } from '@tangle-network/ui/primitives';
import { ArrowDown, ArrowUpRight, Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { rateCents } from '../home/price';
import type { Task } from '../../data/scoreboard';
import Connections from './Connections';
import Trace, { traceColor } from './Trace';
import './scoreboard.css';

const cases: Record<string, string> = {
  'cli-flag': 'CLI flag',
  'null-guard': 'Missing name',
  timezone: 'UTC day',
};

function Results({ task }: { task: Task }) {
  return <div className="fix-results">
    <h3>{task.title}</h3>
    <div className="fix-pair">
      {task.tracks.map(({ name, logo, observation }) => {
        if (!observation) return null;
        const { score, sandbox, cost_usd, seconds } = observation;
        return <div className="fix-agent" key={name}>
          <div className="fix-name"><img src={logo} width={32} height={32} alt="" />{name}</div>
          <strong>{cases[task.id] && score === 1 ? <><Check /> Fixed</> : 'Score ' + score}</strong>
          <dl>
            {cost_usd != null && <div><dt>Prompt cost</dt><dd>{rateCents(cost_usd)}</dd></div>}
            {seconds != null && <div><dt>Prompt time</dt><dd>{seconds} s</dd></div>}
          </dl>
          {sandbox && <span>{sandbox}</span>}
        </div>;
      })}
    </div>
    <div className="score-action">
      <Button asChild variant="outline"><a href={task.href} data-cta="inspect-benchmark">{task.action} <ArrowUpRight /></a></Button>
    </div>
  </div>;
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
    <>
      {task.tracks.length > 2 && tracks.map((current, i) => (
        <SegmentedControl key={i} variant="tabs" aria-label={'Agent ' + (i + 1)}
          value={current.name} onValueChange={name => compare(name, i)}
          options={task.tracks.filter(t => t !== tracks[1 - i]).map(t => ({ value: t.name, label: t.name }))} />
      ))}
      <div className="dials">
        {tracks.map((track, i) => {
          const point = track.points.find(([at]) => at === round);
          const slice = track.slices?.[round];
          return <div className="dial" key={track.name} style={{ color: traceColor(i) }}>
            <div className="trace-label">
              <i aria-hidden="true" />
              {!toast && <img src={track.logo} width={22} height={22} alt="" />}<span>{track.name}</span>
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
    </>
  );
}

function Ticket({ task }: { task: Task }) {
  const parser = task.metric === 'Speedup';
  const campaign = task.metric === 'Score';
  const fixes = campaign && !!cases[task.id];
  const title = fixes ? 'Fix the same bug' : task.title;
  const short = fixes ? 'Bug fixes' : parser ? 'Log parser' : campaign ? task.title : 'Toast';
  return <>
    <span className="ticket-marks">
      {task.agents.slice(0, 3).map(({ name, logo }) => <img key={name} src={logo} width={30} height={30} alt="" />)}
      <span>{task.agents.length > 2 ? task.agents.length + ' coding agents' : task.agents.map(agent => agent.name).join(' + ')}</span>
    </span>
    <strong><span>{title}</span><span>{short}</span></strong>
    {parser ? <span className="rivals">
      {task.tracks.map(track => <span key={track.name}>
        <img src={track.logo} alt="" width={26} height={26} />
        {track.name}
        <b>{track.stopped ? 'Stopped' : track.points.at(-1)![1] + '× faster'}</b>
      </span>)}
    </span> : !campaign && task.prompt && <span className="ticket-brief">{task.prompt}</span>}
  </>;
}

export default function Scoreboard({ tasks }: { tasks: Task[] }) {
  const campaign = tasks.filter(t => t.metric === 'Score');
  const [sample, choose] = useState(campaign[0]?.id);
  const selected = campaign.find(t => t.id === sample);
  const tickets = tasks.filter(t => t.metric !== 'Score' || t === campaign[0]).map(task =>
    task.metric === 'Score' ? { id: 'campaign', task: selected! } : { id: task.id, task });
  const [id, setId] = useState(tickets[0].id);
  const active = tickets.find(ticket => ticket.id === id)!.task;
  return (
    <div className="scoreboard" id="benchmark">
      <Connections active={id} onPick={setId} />
      <div className="tickets" role="group" aria-label="Choose a task">
        {tickets.map(ticket => (
          <Button variant="bare" type="button" key={ticket.id} className="ticket" data-socket={ticket.id}
            aria-pressed={ticket.id === id} onClick={() => setId(ticket.id)}>
            <Ticket task={ticket.task} />
          </Button>
        ))}
      </div>
      <div className="readout" data-theme="website" data-socket="plot">
        {id === 'campaign' && campaign.length > 1 && (
          <SegmentedControl aria-label="Choose a benchmark" value={sample} onValueChange={choose} fill
            options={campaign.map(t => ({ value: t.id, label: cases[t.id] ?? t.title }))} />
        )}
        {active.tracks.every(t => t.observation)
          ? <Results task={active} /> : <Plot key={active.id} task={active} />}
      </div>
    </div>
  );
}
