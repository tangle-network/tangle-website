import { useState } from 'react';
import { Lines } from '@tangle-network/charts/react';
import '@tangle-network/charts/react/live.css';
import { SegmentedControl, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@tangle-network/ui/primitives';
import { nameFor, toast, type BenchmarkSheet } from '../../data/hill-climb';
import type { RunOutcome } from '@tangle-network/ui/story';
import type { Harness } from '../../data/harnesses';

type Comparison = Pick<RunOutcome, 'agent' | 'measure'>;
type ChartProps = { sheet?: BenchmarkSheet; harnesses: Harness[] };
type Props = ChartProps & { parser: Comparison[]; task: string };

function Course({ sheet, harnesses }: ChartProps) {
  const source = sheet || toast;
  const tasks = [...new Set(source.runs.map(run => run.task))];
  const [active, setActive] = useState(tasks[0]);
  const task = tasks.includes(active) ? active : tasks[0];
  const runs = source.runs.filter(run => run.task === task);
  const ids = [...new Set(runs.map(run => run.agent))];
  const [follow, setFollow] = useState(ids[0]);
  const selected = ids.includes(follow) ? follow : ids[0];
  const byAgent = new Map<string, [number, number][]>();
  let min = 0, max = sheet ? -Infinity : 100;
  for (const { agent, round, score } of runs) {
    if (!byAgent.has(agent)) byAgent.set(agent, []);
    byAgent.get(agent)!.push([round, score]);
    min = Math.min(min, score);
    max = Math.max(max, score);
  }
  const lines = [...ids.filter(id => id !== selected), selected].map(id => ({
    name: nameFor(source.agents, id), label: (n: number) => `Round ${n}`,
    points: byAgent.get(id)!.sort((a,b) => a[0] - b[0]),
    color: id === selected ? 'var(--btn-primary-bg)' : 'color-mix(in srgb, var(--soft) 32%, transparent)',
    marker: id === selected ? 'circle' as const : undefined,
  }));
  const ticks = [...new Set([min, (min + max) / 2, max])].map(value => ({ value, label: String(+value.toPrecision(4)) }));
  const mark = (id: string) => {
    const name = nameFor(source.agents, id);
    const agent = harnesses.find(h => h.id === id || h.name === name);
    return <span className="inline-flex items-center gap-2">
      {agent && <img src={agent.logo} width="24" height="24" alt="" />}{agent?.name || name}
    </span>;
  };
  return <>
    <div className="bp-picks">
      {tasks.length > 1 ?
        <Select value={task} onValueChange={setActive}>
          <SelectTrigger size="lg" aria-label="Task"><SelectValue /></SelectTrigger>
          <SelectContent>{tasks.map(id => <SelectItem key={id} value={id}>{nameFor(source.tasks, id)}</SelectItem>)}</SelectContent>
        </Select> : <strong>{nameFor(source.tasks, task)}</strong>}
      {ids.length > 1 ?
        <Select value={selected} onValueChange={setFollow}>
          <SelectTrigger size="lg" aria-label="Agent"><SelectValue /></SelectTrigger>
          <SelectContent>{ids.map(id => <SelectItem key={id} value={id}>{mark(id)}</SelectItem>)}</SelectContent>
        </Select> : mark(selected)}
    </div>
    <figure aria-label={`Score by round for ${nameFor(source.tasks, task)}`}>
      <div>{sheet ? 'Score' : 'Toast score'}</div>
      <Lines series={lines} rows={10} axis={String} ticks={ticks} />
      <div>Round</div>
    </figure>
  </>;
}

export default function Climb({ sheet, parser, task, harnesses }: Props) {
  const [choice, change] = useState('rounds');
  const rows = sheet?.runs.filter(r => r.agent && r.task && Number.isFinite(r.score) && Number.isFinite(r.round));
  const ready = sheet && rows?.length ? { ...sheet, runs: rows } : undefined;
  return <section className="wrap bp-split" id="benchmark" aria-labelledby="benchmark-title">
    <div className="bp-caption">
      <h2 id="benchmark-title" className="display">Benchmark agents on your task.</h2>
      <p>Give each agent a fresh copy of the same project. Run your benchmark after each change and keep the patch that works best.</p>
      <a className="jump" href="/benchmarks/" data-cta="use-case-benchmark">Explore benchmarks <span aria-hidden="true">→</span></a>
    </div>
    <div className="bp-instrument bp-plot" data-theme="light">
      <SegmentedControl value={choice} onValueChange={change} aria-label="Benchmark" size="lg" fill
        options={[{ value: 'rounds', label: 'Hill climb' }, { value: 'parser', label: 'Parser speed' }]} />
      {choice === 'rounds' ? <Course sheet={ready} harnesses={harnesses} /> :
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
