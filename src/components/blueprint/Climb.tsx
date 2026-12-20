import { useState } from 'react';
import { Lines } from '@tangle-network/charts/react';
import '@tangle-network/charts/react/live.css';
import { SegmentedControl } from '@tangle-network/ui/primitives';
import { nameFor, toast, type BenchmarkSheet } from '../../data/hill-climb';
import type { RunOutcome } from '@tangle-network/ui/story';

type Comparison = Pick<RunOutcome, 'agent' | 'measure'>;
type Props = { sheet?: BenchmarkSheet; parser: Comparison[]; task: string };

function Course({ sheet }: Pick<Props, 'sheet'>) {
  const source = sheet || toast;
  const tasks = [...new Set(source.runs.map(run => run.task))];
  const [active, setActive] = useState(tasks[0]);
  const task = tasks.includes(active) ? active : tasks[0];
  const runs = source.runs.filter(run => run.task === task);
  const ids = [...new Set(runs.map(run => run.agent))];
  const [follow, setFollow] = useState(ids[0]);
  const selected = ids.includes(follow) ? follow : ids[0];
  const byAgent = new Map<string, [number, number][]>();
  for (const { agent, round, score } of runs) {
    if (!byAgent.has(agent)) byAgent.set(agent, []);
    byAgent.get(agent)!.push([round, score]);
  }
  const lines = [...ids.filter(id => id !== selected), selected].map(id => ({
    name: nameFor(source.agents, id), label: (n: number) => `Round ${n}`,
    points: byAgent.get(id)!.sort((a,b) => a[0] - b[0]),
    color: id === selected ? 'var(--btn-primary-bg)' : 'rgba(101,115,159,.32)',
    marker: id === selected ? 'circle' as const : undefined,
  }));
  const scores = runs.map(r => r.score);
  const min = Math.min(0,...scores), max = sheet ? Math.max(...scores) : 100;
  const ticks = [...new Set([min, (min + max) / 2, max])].map(value => ({ value, label: String(+value.toPrecision(4)) }));
  return <>
    <div className="bp-picks">
      {tasks.length > 1 ?
        <label>Task<select value={task} onChange={e => setActive(e.target.value)}>
          {tasks.map(id => <option key={id} value={id}>{nameFor(source.tasks, id)}</option>)}
        </select></label> : <strong>{nameFor(source.tasks, task)}</strong>}
      {ids.length > 1 ?
        <label>Agent<select value={selected} onChange={e => setFollow(e.target.value)}>
          {ids.map(id => <option key={id} value={id}>{nameFor(source.agents, id)}</option>)}
        </select></label> : <span>{nameFor(source.agents, selected)}</span>}
    </div>
    <figure aria-label={`Score by round for ${nameFor(source.tasks, task)}`}>
      <div>{sheet ? 'Score' : 'Toast score'}</div>
      <Lines series={lines} rows={7} axis={String} ticks={ticks} />
      <div>Round</div>
    </figure>
  </>;
}

export default function Climb({ sheet, parser, task }: Props) {
  const [choice, change] = useState('rounds');
  const ready = sheet?.runs?.some(r => Number.isFinite(r.score) && Number.isFinite(r.round)) ? sheet : undefined;
  return <section className="wrap bp-split" id="benchmark" aria-labelledby="benchmark-title">
    <div className="bp-caption">
      <h2 id="benchmark-title" className="display">Benchmark agents on your task.</h2>
      <p>Give each agent a fresh copy of the same project. Run your benchmark after each change and keep the patch that works best.</p>
      <a className="jump" href="/benchmarks/" data-cta="use-case-benchmark">Explore benchmarks <span aria-hidden="true">→</span></a>
    </div>
    <div className="bp-instrument bp-plot" data-theme="light">
      <SegmentedControl value={choice} onValueChange={change} aria-label="Benchmark" size="lg" fill
        options={[{ value: 'rounds', label: 'Hill climb' }, { value: 'parser', label: 'Parser speed' }]} />
      {choice === 'rounds' ? <Course sheet={ready} /> :
        <div className="bp-race">
          <p>{task}</p>
          {parser.map(({ agent, measure }) => <div key={agent.id}>
            <img src={agent.logo} width="30" height="30" alt="" />
            <strong>{agent.name}</strong>
            <span>{measure?.before} → {measure?.after}</span>
            <b>{measure?.result}</b>
          </div>)}
        </div>}
    </div>
  </section>;
}
