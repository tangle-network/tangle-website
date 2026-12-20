import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button, SegmentedControl } from '@tangle-network/ui/primitives';
import { Lines } from '@tangle-network/charts/react';
import '@tangle-network/charts/react/live.css';
import benchmarkFile from '../../data/harness-benchmark.json?url';
import type { HillData } from '../../data/hill';
import Scenery from './Scenery';
import CopyLink from './CopyLink';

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

const shortName: Record<string, string> = {
  schedule: 'Jobs', pack: 'Cuts', tour: 'Tour', wire: 'Wire', depots: 'Depots',
};
const unit: Record<string, string> = {
  schedule: 'Longest load', pack: 'Rolls used', tour: 'Blocks traveled', wire: 'Wiring cost', depots: 'Total distance',
};

function summarize(runs: Worker[]) {
  const counts = {improved: 0, tied: 0, worse: 0, unpaired: 0};
  for (const run of runs) counts[outcome(run)]++;
  return counts;
}

function RunBook({runs, task, linked}: {runs: Worker[]; task: HillData['tasks'][number]; linked?: string}) {
  // Open to an improvement if there was one. Preserve the original order
  // and position so every trial, including the misses, can be inspected.
  const [index, setIndex] = useState(() => {
    const requested = runs.findIndex(run => run.sandbox === linked);
    if (requested !== -1) return requested;
    return Math.max(0, runs.findIndex(run => outcome(run) === 'improved'));
  });
  if (!runs.length) return <p>No runs for this task.</p>;
  const {sandbox, scores} = runs[index];
  const counts = summarize(runs);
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
    <p>Unpaired runs lack a score in round 1 or {scores.length}.</p>
    <div className="readout score-key">
      <h3>{unit[task.id]}</h3>
      <span>{task.minimum == null ? 'Lower is better' : 'Best possible ' + task.minimum.toLocaleString('en-US')}</span>
    </div>
    <dl className="rounds">
      {scores.map((score, i) => <div key={i}>
        <dt>Round {i + 1}</dt>
        <dd data-optimal={score != null && score === task.minimum || undefined}>{score == null ? '—' : score.toLocaleString('en-US')}</dd>
      </div>)}
    </dl>
    {scores.includes(null) && <p className="missing-rounds">— No valid score</p>}
    <div className="pager">
      <Button variant="outline" size="icon" aria-label="Previous sandbox"
        onClick={() => setIndex((index + runs.length - 1) % runs.length)}><ChevronLeft/></Button>
      <span>Run {index + 1} of {runs.length}
        <CopyLink className="result-link" href={'/?result=' + encodeURIComponent(sandbox) + '#benchmark-result'}
          label="Copy result link" caption={sandbox}/>
      </span>
      <Button variant="outline" size="icon" aria-label="Next sandbox"
        onClick={() => setIndex((index + 1) % runs.length)}><ChevronRight/></Button>
    </div>
  </div>;
}

function Compare({data}: {data: HillData}) {
  const {tasks, agents, workers} = data;
  const [pick, setPick] = useState<{task: string; agent: string; sandbox?: string}>({task: 'pack', agent: 'codex'});
  useEffect(() => {
    const id = new URLSearchParams(location.search).get('result');
    const run = workers.find(row => row.sandbox === id);
    if (run) setPick({task: run.task, agent: run.agent, sandbox: run.sandbox});
  }, [workers]);
  const task = tasks.find(t => t.id === pick.task) ?? tasks[0];
  const agent = agents.find(a => a.id === pick.agent) ?? agents[0];
  const runs = workers.filter(run => run.task === task.id && run.agent === agent.id);

  return <div className="instrument" id="benchmark-result" data-theme="website">
    <div className="assignment">
      <SegmentedControl aria-label="Benchmark task" fill size="sm" value={task.id}
        onValueChange={task => setPick({task, agent: agent.id})}
        options={tasks.map(t => ({value: t.id, label: <span className="task-label" title={t.title}>{shortName[t.id] ?? t.title}</span>}))}/>
      <h3>{task.title}</h3>
      <details>
        <summary>Read the prompt</summary>
        <p>{task.prompt}</p>
      </details>
    </div>
    <SegmentedControl className="bench-choices" aria-label="Coding agent" size="sm" fill
      value={agent.id} onValueChange={agent => setPick({task: task.id, agent})} options={agents.map(a => ({
        value: a.id,
        label: <span className="bench-choice" title={a.name}>
          <img src={a.logo} alt={a.name} width="21" height="21"/>
          <span aria-hidden="true">{a.name}</span>
        </span>,
      }))}/>
    <div className="bench-agent">
      <strong>{agent.name}</strong>
      <small>{agent.model}</small>
    </div>
    <RunBook runs={runs} task={task} linked={pick.sandbox} key={pick.sandbox ?? agent.id + task.id}/>
  </div>;
}

export default function Hill({data}: {data: HillData}) {
  const counts = summarize(data.workers);
  const paired = data.workers.length - counts.unpaired;
  const scored = data.workers.reduce((sum, run) => sum + run.scores.filter(n => n != null).length, 0);
  return <section id="hill" className="room climb" aria-labelledby="hill-title">
    <Scenery name="hill"/>
    <div className="wrap">
      <div className="hill-intro">
        <h2 className="display" id="hill-title">Benchmark your agents.</h2>
        <p className="lead">We gave {data.agents.length} coding agents {data.tasks.length} tasks in {data.workers.length} sandboxes.
          Tangle ran {data.peak} of them at once.</p>
      </div>
      <div className="hill-desk">
        <Compare data={data}/>
        <div className="hill-side">
          <div className="instrument toast-plot" data-theme="website"><ToastClimb/></div>
          <details className="fleet-note">
            <summary>Compute for all {data.workers.length} runs <strong>${data.compute.toFixed(3)}</strong></summary>
            <p>That covers the sandboxes from startup to shutdown. Codex used existing ChatGPT plans.
              The other agents used free models on Tangle Router.</p>
            <p>{scored} of {(data.workers.length * data.rounds).toLocaleString('en-US')} rounds scored.
              Of the {paired} sandboxes with a first and final score, {counts.improved} improved, {counts.tied} tied and {counts.worse} did worse.
              {' '}{data.optimalStarts} already had the best possible score in round 1.</p>
            <p>Agents used different models and ran different numbers of times. <a href="#bill">Estimate your own run →</a></p>
          </details>
        </div>
      </div>
      <div className="hill-footer">
        <a href="/benchmarks/" className="mk-btn mk-primary">Explore benchmarks →</a>
        <a className="mk-btn mk-ghost" download="harness-benchmark.json" href={benchmarkFile}>
          Download all {data.workers.length} runs ↓
        </a>
      </div>
    </div>
  </section>;
}
