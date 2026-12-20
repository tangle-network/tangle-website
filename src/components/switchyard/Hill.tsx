import { useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { Lines } from '@tangle-network/charts/react';
import '@tangle-network/charts/react/live.css';
import benchmark from '../../data/harness-benchmark.json';
import Scenery from './Scenery';

// Only the consecutive scores printed by OpenCode for seed 7 in
// opencode-toast.cast. The recording skips the next rounds.
const toast: [number, number][] = [[1,6.76],[2,14.92],[3,21.02],[4,35.84],[5,59.11],[6,80.62],[7,95.19]];

function ToastClimb() {
  return <>
    <div className="readout">
      <h3>Make the perfect toast.</h3>
      <a href="/?watch=opencode#terminal"><img src="/images/harness/opencode.svg" alt="" width="21" height="21"/> Watch OpenCode ↗</a>
    </div>
    <figure aria-label="Toast score by round">
      <figcaption>Toast score</figcaption>
      <Lines series={[{ name: 'Toast score', label: round => 'Round ' + round, points: toast,
        color: 'var(--btn-primary-bg)', marker: 'circle' }]} rows={11}
        axis={String} ticks={[0,50,100].map(value => ({value, label: String(value)}))}/>
      <div>Round</div>
    </figure>
  </>;
}

function Compare({logos}: {logos: Record<string, string>}) {
  const [task, setTask] = useState(benchmark.tasks[0].id);
  const runs = benchmark.runs.filter(run => run.task === task);
  const rounds = [...new Set(runs.map(run => run.round))].sort((a,b) => a - b);
  const [selected, setRound] = useState(rounds[0]);
  const round = rounds.includes(selected) ? selected : rounds[0];
  return <div className="compare">
    <div className="readout">
      <h3>Give both agents the same bug.</h3>
      <a href="/examples/?example=evals/compare-harnesses#quickstart-title">Get the code ↗</a>
    </div>
    <div className="assignment">
      <select id="assignment" value={task} aria-label="Bug to fix" onChange={event => setTask(event.target.value)}>
        {benchmark.tasks.map(({id,title}) => <option key={id} value={id}>{title}</option>)}
      </select>
      <ChevronDown aria-hidden="true" size={18}/>
    </div>
    {rounds.length > 1 && <label>Round <select value={round} onChange={event => setRound(Number(event.target.value))}>
      {rounds.map(n => <option value={n} key={n}>{n}</option>)}
    </select></label>}
    <div className="readout price-key"><span>Round {round}</span><span>Prompt cost</span></div>
    <div aria-live="polite">
      {runs.filter(run => run.round === round).map(run => {
        const agent = benchmark.agents.find(a => a.id === run.agent);
        return <div className="measurement" key={run.sandbox}>
          <span>{logos[run.agent] && <img src={logos[run.agent]} alt="" width="22" height="22"/>}{agent?.name ?? run.agent}</span>
          <span className="verdict">{run.score === 1 && <Check size={16} aria-hidden="true"/>}
            {run.score === 1 ? 'Fixed' : 'Unfixed'}</span>
          <span title={'$' + run.cost_usd}>${run.cost_usd.toFixed(5)}</span>
        </div>;
      })}
    </div>
  </div>;
}

export default function Hill({logos}: {logos: Record<string, string>}) {
  return <section id="hill" className="room climb" aria-labelledby="hill-title">
    <Scenery name="hill"/>
    <div className="wrap">
      <div className="hill-intro">
        <h2 className="display" id="hill-title">Benchmark your agents.</h2>
        <p className="lead">Run the same task in separate sandboxes. Give each agent its score and another try.</p>
      </div>
      <div className="instrument" data-theme="website">
        <Compare logos={logos}/>
        <ToastClimb/>
      </div>
      <a href="/benchmarks/" className="mk-btn mk-ghost">Explore benchmarks →</a>
    </div>
  </section>;
}
