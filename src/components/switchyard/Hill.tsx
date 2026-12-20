import { useState } from 'react';
import { Lines } from '@tangle-network/charts/react';
import '@tangle-network/charts/react/live.css';
import { evolveRun } from '../../data/benchmark';

type Named = string | {id: string; name?: string; label?: string; title?: string; prompt?: string};
type Round = {task: string; agent: string; round: number; score: number};
type Benchmark = {tasks: Named[]; agents: Named[]; runs: Round[]; source: string; measured: string};
function label(items: Named[], id: string) {
  const item = items.find(x => typeof x === 'string' ? x === id : x.id === id);
  return typeof item === 'string' ? item : item?.name ?? item?.label ?? item?.title ?? item?.prompt ?? id;
}

// Only the consecutive rounds printed by OpenCode for seed 7 in
// opencode-toast.cast. The recording skips the next rounds.
const toast: [number, number][] = [[1,6.76],[2,14.92],[3,21.02],[4,35.84],[5,59.11],[6,80.62],[7,95.19]];

function Scores({points, title, ticks}: {points: [number, number][]; title: string; ticks: number[]}) {
  return <figure aria-label={title + ' by round'}>
    <figcaption>{title}</figcaption>
    <Lines series={[{ name: title, label: round => 'Round ' + round, points,
      color: 'var(--btn-primary-bg)', marker: 'circle' }]} rows={6}
      axis={String} ticks={ticks.map(value => ({value, label: String(value)}))}/>
    <div>Round</div>
  </figure>;
}

function Measured({data}: {data: Benchmark}) {
  const tasks = [...new Set(data.runs.map(run => run.task))];
  const [task, setTask] = useState(tasks[0]);
  const runs = data.runs.filter(run => run.task === task);
  const agents = [...new Set(runs.map(run => run.agent))];
  const [chosen, setAgent] = useState(agents[0]);
  const agent = agents.includes(chosen) ? chosen : agents[0];
  const points = runs.filter(run => run.agent === agent).sort((a,b) => a.round - b.round)
    .map(({round, score}): [number, number] => [round, score]);
  const scores = runs.map(run => run.score);
  const ticks = [...new Set([Math.min(0,...scores), Math.max(...scores)])];
  return <div className="instrument" data-theme="website">
    <label>Task <select value={task} onChange={event => setTask(event.target.value)}>
      {tasks.map(id => <option key={id} value={id}>{label(data.tasks, id)}</option>)}
    </select></label>
    <label>Agent <select value={agent} onChange={event => setAgent(event.target.value)}>
      {agents.map(id => <option key={id} value={id}>{label(data.agents, id)}</option>)}
    </select></label>
    <Scores points={points} title="Score" ticks={ticks}/>
  </div>;
}

export default function Hill({benchmark}: {benchmark?: unknown}) {
  const data = benchmark as Benchmark | undefined;
  return <section id="hill" className="room climb" aria-labelledby="hill-title">
    <div className="scenery"><img src="/images/switchyard/hill.webp" alt="" loading="lazy"/></div>
    <div className="wrap">
      <h2 className="display" id="hill-title">Which agent climbs higher?</h2>
      <p className="lead">Give agents the same task in separate sandboxes. Measure each attempt against the same goal.</p>
      {data?.runs.length ? <Measured data={data}/> : <div className="instrument" data-theme="website">
        <div className="readout">
          <h3>Make the perfect toast.</h3>
          <a href="/?watch=opencode#terminal"><img src="/images/harness/opencode.svg" alt="" width="22" height="22"/> OpenCode ↗</a>
        </div>
        <Scores points={toast} title="Toast score" ticks={[0,50,100]}/>
        <div className="readout">
          <h3>Speed up the same parser.</h3>
          <a href="/runs/five-agents/">Watch both ↗</a>
        </div>
        {evolveRun.outcomes.map(({agent, measure}) => <div className="measurement" key={agent.id}>
          <img src={agent.logo} width="22" height="22" alt=""/>{agent.name}
          <span>{measure?.before} → {measure?.after}</span>
        </div>)}
      </div>}
      <a href="/benchmarks/" className="mk-btn mk-ghost">Explore benchmarks →</a>
    </div>
  </section>;
}

