import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Lines } from '@tangle-network/charts/react';
import '@tangle-network/charts/react/live.css';
import {
  Button, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, SegmentedControl,
} from '@tangle-network/ui/primitives';
import { change, outcomes, type Campaign, type Worker } from './climb';
import ShareLink from './ShareLink';

const number = new Intl.NumberFormat('en-US').format;
const results = { improved: 'Improved', tied: 'Tied', worse: 'Got worse', missing: 'Missing first or last score' };
type Result = keyof typeof results;

function Plot({ scores, unit }: { scores: Worker['scores']; unit: string }) {
  // Keep the scale tight enough to show a change of one roll. The chart starts
  // at zero, so offset coordinates and restore the units on every label.
  const valid = scores.filter(score => score != null);
  const lo = Math.min(...valid);
  const hi = Math.max(...valid);
  const step = Math.max(1, Math.ceil((hi - lo) / 3));
  const base = lo === hi ? lo - 2 : lo;
  const format = (n: number) => number(n + base);
  const ticks = [0, 1, 2, 3, 4].map(i => ({ value: i * step, label: format(i * step) }));
  const points: [number, number][] = [];
  const gaps: { at: number; label: string; id: string }[] = [];
  scores.forEach((score, i) => {
    if (score == null) gaps.push({ at: i + 1, label: 'Round ' + (i + 1), id: String(i) });
    else points.push([i + 1, score - base]);
  });
  return (
    <figure className="job-plot" aria-label={unit + ' by round'}>
      <figcaption>{unit} <span>Lower is better</span></figcaption>
      <div className="climb-plot">
        {valid.length ? <Lines series={[{
          name: unit, points, label: round => 'Round ' + round,
          color: 'var(--climb-line)', dots: !!gaps.length, marker: 'circle',
        }]} rows={gaps.length ? 12 : 10} axis={() => ''} format={format} ticks={ticks}
          strip={{ label: 'No score', points: gaps }} />
          : <p>No round produced a score in this sandbox.</p>}
      </div>
      <ol>{scores.map((score, i) => (
        <li key={i}>Round {i + 1}<b>{score == null ? <span aria-label="No score">—</span> : number(score)}</b></li>
      ))}</ol>
    </figure>
  );
}

export default function Hill({ tasks, agents, rounds }: Campaign) {
  const [id, select] = useState('pack');
  const [agent, filter] = useState('all');
  const [outcome, narrow] = useState<Result>();
  const [index, show] = useState(0);
  const viewer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const linked = new URL(location.href).searchParams.get('run');
    if (!linked) return;
    for (const task of tasks) {
      const position = task.workers.findIndex(w => w.sandbox === linked);
      if (position >= 0) {
        select(task.id);
        show(position);
        break;
      }
    }
  }, [tasks]);
  const task = tasks.find(t => t.id === id) ?? tasks[0];
  const group = agent === 'all' ? task.workers : task.workers.filter(w => w.agent === agent);
  const counts = outcomes(group);
  const workers = outcome ? group.filter(w => change(w) === outcome) : group;
  const run = workers[index];
  const current = agents.find(a => a.id === run?.agent);
  const reset = (result?: Result) => {
    narrow(result);
    show(0);
  };
  const choose = (result: Result) => {
    reset(result === outcome ? undefined : result);
    const chart = viewer.current;
    if (chart && chart.getBoundingClientRect().top < 0) {
      chart.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    }
  };
  return (
    <div className="climb-board">
      <div className="climb-picker">
        <SegmentedControl aria-label="Benchmark task" size="sm" value={task.id}
          onValueChange={value => { select(value); reset(); }}
          options={tasks.map(t => ({ value: t.id, label: t.label }))} />
        <Select value={agent} onValueChange={value => { filter(value); reset(); }}>
          <SelectTrigger aria-label="Filter by agent"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All agents</SelectItem>
            {agents.map(a => <SelectItem value={a.id} key={a.id}>
              <span className="job-choice"><img src={a.logo} alt="" width="20" height="20" />{a.name}</span>
            </SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div className="job-score" aria-live="polite">
        <div className="climb-task">
          <h4>{task.title}</h4>
          <details>
            <summary>Read the prompt</summary>
            <p>{task.prompt}</p>
          </details>
        </div>
        <div className="till-lines" role="group" aria-label="Browse runs by outcome">
          <div>Round 1 to round {rounds}<i /><strong>{group.length} runs</strong></div>
          {(Object.keys(results) as Result[]).map(key =>
            <Button key={key} type="button" variant="bare" disabled={!counts[key]} aria-pressed={outcome === key}
              onClick={() => choose(key)}>
              {results[key]}<i />{counts[key]}<ChevronRight size={16} aria-hidden="true" />
            </Button>)}
        </div>
      </div>
      {run && current ? <div className="climb-run" id="benchmark-run" ref={viewer}>
        <div className="climb-switch">
          <strong><img src={current.logo} alt="" width="24" height="24" />{current.name}</strong>
          <div>
            <Button variant="ghost" size="icon" disabled={workers.length < 2} aria-label="Previous sandbox"
              onClick={() => show((index + workers.length - 1) % workers.length)}><ChevronLeft /></Button>
            <span aria-live="polite">{index + 1} / {workers.length}</span>
            <Button variant="ghost" size="icon" disabled={workers.length < 2} aria-label="Next sandbox"
              onClick={() => show((index + 1) % workers.length)}><ChevronRight /></Button>
          </div>
        </div>
        <div className="climb-id"><span>{run.sandbox}</span> · {results[change(run)]}</div>
        <Plot key={run.sandbox} scores={run.scores} unit={task.unit} />
        <div className="climb-source">
          <span>{current.model}</span>
          <ShareLink key={run.sandbox} subject="run" href={'/?run=' + encodeURIComponent(run.sandbox) + '#benchmark-run'} />
        </div>
      </div> : <p>No sandboxes ran this task with this agent.</p>}
    </div>
  );
}
