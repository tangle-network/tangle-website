import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button, Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@tangle-network/ui/primitives';
import { Lines } from '@tangle-network/charts/react';
import '@tangle-network/charts/react/live.css';
import benchmarkFile from '../../data/harness-benchmark.json?url';
import type { HillData } from '../../data/hill';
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

type Worker = HillData['workers'][number];

// All five tasks minimize a cost. Never use the best intermediate score
// in place of a missing final submission.
function outcome({scores}: Worker) {
  const first = scores[0], last = scores[scores.length - 1];
  if (first == null || last == null) return 'unpaired';
  return last < first ? 'improved' : last > first ? 'worse' : 'tied';
}

const unit: Record<string, string> = {
  schedule: 'Longest load', pack: 'Rolls used', tour: 'Blocks traveled', wire: 'Wiring cost', depots: 'Total distance',
};

function RunBook({runs, task}: {runs: Worker[]; task: string}) {
  // Open to an improvement if there was one. Preserve the original order
  // and position so every trial, including the misses, can be inspected.
  const [index, setIndex] = useState(() => Math.max(0, runs.findIndex(run => outcome(run) === 'improved')));
  if (!runs.length) return <p>No runs for this task.</p>;
  const {sandbox, scores} = runs[index];
  const counts = {improved: 0, tied: 0, worse: 0, unpaired: 0};
  for (const run of runs) counts[outcome(run)]++;
  return <div className="run-book" aria-live="polite" aria-atomic="true">
    <div className="readout">
      <h3>{runs.length} {runs.length === 1 ? 'sandbox' : 'sandboxes'}</h3>
      <span>Round 1 → {scores.length}</span>
    </div>
    <dl className="outcomes">
      <div><dt>Improved</dt><dd>{counts.improved}</dd></div>
      <div><dt>Tied</dt><dd>{counts.tied}</dd></div>
      <div><dt>Worse</dt><dd>{counts.worse}</dd></div>
      <div><dt>Unpaired</dt><dd>{counts.unpaired}</dd></div>
    </dl>
    <p>Unpaired runs lack a first or final score. A dash means no score.</p>
    <div className="readout score-key">
      <h3>{unit[task]}</h3>
      <span>Lower is better</span>
    </div>
    <dl className="rounds">
      {scores.map((score, i) => <div key={i}>
        <dt>Round {i + 1}</dt>
        <dd>{score == null ? '—' : score.toLocaleString('en-US')}</dd>
      </div>)}
    </dl>
    <div className="pager">
      <Button variant="outline" size="icon" aria-label="Previous sandbox"
        onClick={() => setIndex((index + runs.length - 1) % runs.length)}><ChevronLeft/></Button>
      <span>Run {index + 1} of {runs.length}<code>{sandbox}</code></span>
      <Button variant="outline" size="icon" aria-label="Next sandbox"
        onClick={() => setIndex((index + 1) % runs.length)}><ChevronRight/></Button>
    </div>
  </div>;
}

function Compare({data}: {data: HillData}) {
  const {tasks, agents, workers} = data;
  const [taskId, setTask] = useState('pack');
  const [agentId, setAgent] = useState('codex');
  const task = tasks.find(t => t.id === taskId) ?? tasks[0];
  const agent = agents.find(a => a.id === agentId) ?? agents[0];
  const runs = workers.filter(run => run.task === task.id && run.agent === agent.id);

  return <div className="instrument" data-theme="website">
    <div className="assignment">
      <Select value={task.id} onValueChange={setTask}>
        <SelectTrigger aria-label="Benchmark task" size="lg"><SelectValue>{task.title}</SelectValue></SelectTrigger>
        <SelectContent data-theme="website" className="hill-options">
          {tasks.map(({id, title}) => <SelectItem key={id} value={id}>{title}</SelectItem>)}
        </SelectContent>
      </Select>
      <details>
        <summary>Read the prompt</summary>
        <p>{task.prompt}</p>
      </details>
    </div>
    <div className="bench-agent">
      <Select value={agent.id} onValueChange={setAgent}>
        <SelectTrigger aria-label="Coding agent" size="lg">
          <SelectValue><img src={agent.logo} width="22" height="22" alt=""/>{agent.name}</SelectValue>
        </SelectTrigger>
        <SelectContent data-theme="website" className="hill-options">
          {agents.map(a => <SelectItem key={a.id} value={a.id} textValue={a.name}>
            <img src={a.logo} alt="" width="22" height="22"/>{a.name}
          </SelectItem>)}
        </SelectContent>
      </Select>
      <code>{agent.model}</code>
    </div>
    <RunBook runs={runs} task={task.id} key={agent.id + task.id}/>
  </div>;
}

export default function Hill({data}: {data: HillData}) {
  return <section id="hill" className="room climb" aria-labelledby="hill-title">
    <Scenery name="hill"/>
    <div className="wrap">
      <div className="hill-intro">
        <h2 className="display" id="hill-title">Benchmark your agents.</h2>
        <p className="lead">We gave {data.agents.length} coding agents {data.rounds} tries at each of {data.tasks.length} tasks.
          Tangle ran {data.workers.length} sandboxes, up to {data.peak} at once.</p>
      </div>
      <div className="hill-desk">
        <Compare data={data}/>
        <div className="hill-side">
          <div className="instrument toast-plot" data-theme="website"><ToastClimb/></div>
        </div>
      </div>
      <div className="hill-footer">
        <a href="/benchmarks/" className="mk-btn mk-ghost">Explore benchmarks →</a>
        <a className="quiet" download="harness-benchmark.json" href={benchmarkFile}>
          Download all {data.workers.length} runs ↓
        </a>
      </div>
    </div>
  </section>;
}
