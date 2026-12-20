import { useState, type ComponentProps } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Lines } from '@tangle-network/charts/react';
import '@tangle-network/charts/react/live.css';
import { WorkFilter } from '@tangle-network/ui/chat';
import { Button, SegmentedControl } from '@tangle-network/ui/primitives';
import type { HillClimb } from '../../data/hill-climb';
import './scoreboard.css';

type Task = HillClimb['tasks'][number];
type Entry = Task['entries'][number];
type Trial = Entry['trials'][number];
type Plot = ComponentProps<typeof Lines>;
const count = new Intl.NumberFormat('en-US').format;
const scoreText = (score: number | null) => score === null ? '—' : count(score);
const roundLabel = (round: number) => 'Round ' + round;

function runLabel({ scores }: Trial, index: number) {
  const first = scores[0], last = scores[scores.length - 1];
  const label = 'Run ' + (index + 1) + ' · ';
  if (first !== null && last !== null) return label + count(first) + ' → ' + count(last);
  return label + (scores.some(score => score !== null) ? 'Unpaired' : 'No scores');
}

// Lead with one hill climb while keeping the sample size and every other
// outcome in view. Preserve the original order and number of the runs.
function initialRun(trials: Trial[]) {
  const gain = trials.findIndex(({ scores }) => {
    const first = scores[0], last = scores[scores.length - 1];
    return first !== null && last !== null && last < first;
  });
  if (gain >= 0) return gain;
  const coverage = trials.map(t => t.scores.filter(score => score !== null).length);
  return coverage.indexOf(Math.max(...coverage));
}

function Curve({ scores, unit }: Trial & { unit: string }) {
  const series: Plot['series'] = [];
  const missing: NonNullable<Plot['strip']>['points'] = [];
  const color = 'var(--btn-primary-bg)';
  scores.forEach((score, i) => {
    const round = i + 1;
    if (score === null) {
      missing.push({ at: round, id: String(round), label: roundLabel(round) });
      return;
    }
    // A blank breaks the line. Never join both sides of a missed round.
    if (!i || scores[i - 1] === null) {
      series.push({ name: unit, color, marker: 'circle', points: [], label: roundLabel });
    }
    series[series.length - 1].points.push([round, score]);
  });
  return <figure className="cr-chart" aria-label={unit + ' by round'}>
    <figcaption>{unit} <span>Lower is better</span></figcaption>
    <div className="cr-plot">
      {series.length ? <Lines series={series} rows={12} format={count}
        axis={n => Number.isInteger(n) ? roundLabel(n) : ''}
        strip={missing.length ? { label: 'No score', points: missing } : undefined} />
        : <p>No submission scored in this sandbox.</p>}
    </div>
    <dl className="cr-scores">
      {scores.map((score, index) => <div key={index}>
        <dt>{roundLabel(index + 1)}</dt><dd>{scoreText(score)}</dd>
      </div>)}
    </dl>
  </figure>;
}

function Trace({ entry, unit }: { entry: Entry; unit: string }) {
  const { name, model, logo, trials } = entry;
  const [index, select] = useState(() => initialRun(trials));
  const trial = trials[index];
  return <div className="cr-trace">
    <div className="cr-selection">
      <div className="cr-agent"><img alt="" width="30" height="30" src={logo} />{name}</div>
      <div className="cr-pager">
        <Button size="icon" variant="ghost" aria-label="Previous run"
          onClick={() => select((index + trials.length - 1) % trials.length)}><ChevronLeft /></Button>
        <div className="cr-picker">
          <WorkFilter label="Choose a sandbox run" value={String(index)} onChange={value => select(Number(value))}
            options={trials.map((run, i) => ({ value: String(i), label: runLabel(run, i) }))} />
        </div>
        <Button size="icon" variant="ghost" aria-label="Next run"
          onClick={() => select((index + 1) % trials.length)}><ChevronRight /></Button>
      </div>
    </div>
    <div className="cr-run-id" aria-live="polite"><span>{model}</span><span>{trial.sandbox}</span></div>
    <Curve key={trial.sandbox} unit={unit} {...trial} />
  </div>;
}

function Board({ task, rounds }: { task: Task; rounds: number }) {
  const [agent, select] = useState(task.entries[0].id);
  const entry = task.entries.find(e => e.id === agent)!;
  const { improved, tied, worse, unpaired } = task.outcomes;
  const paired = entry.paired;
  const pairs = paired.improved + paired.tied + paired.worse;
  return <>
    <div className="cr-board">
      <div className="cr-brief">
        <h3>{task.title}</h3>
        <p>First to last round across {improved + tied + worse + unpaired} runs</p>
        <dl className="cr-totals">
          <div><dt>Improved</dt><dd>{improved}</dd></div>
          <div><dt>Tied</dt><dd>{tied}</dd></div>
          <div><dt>Worse</dt><dd>{worse}</dd></div>
          <div><dt>Unpaired</dt><dd>{unpaired}</dd></div>
        </dl>
        <p>Rounds scored by agent</p>
        <SegmentedControl className="cr-choices" aria-label="Benchmark agent" value={agent} onValueChange={select} fill
          options={task.entries.map(e => ({ value: e.id, label: <span className="cr-option">
            <img alt="" width="22" height="22" src={e.logo} />
            <span>{e.name}</span><small>{e.scored} of {e.attempts}</small>
          </span> }))} />
        <div className="cr-paired" aria-live="polite">
          <strong>{entry.name} · {pairs} of {entry.trials.length} paired</strong>
          {pairs > 0 && <span>{paired.improved} improved · {paired.tied} tied · {paired.worse} worse</span>}
        </div>
      </div>
      <Trace key={agent} entry={entry} unit={task.unit} />
    </div>
    <div className="cr-method">
      <p>A pair needs scores in rounds 1 and {rounds}. Models and run counts vary by agent.</p>
      <details><summary>Read the prompt</summary><p>{task.prompt}</p></details>
    </div>
  </>;
}

export default function Scoreboard({ data }: { data: HillClimb }) {
  const { tasks, agents, rounds, scored, attempts, fleet } = data;
  const [id, select] = useState(tasks.find(t => t.outcomes.improved)?.id ?? tasks[0].id);
  const task = tasks.find(t => t.id === id)!;
  return <>
    <div className="cr-board-header">
      <h2 className="display" id="benchmark-title">Run a hill climb with {count(fleet.agents)} sandboxes.</h2>
      <p className="lead">We gave {agents} coding agents the same {tasks.length} tasks.
        Each agent kept its files and tried again with a score or an error from the previous round.</p>
    </div>
    <div className="cr-matrix">
      <dl className="cr-scale">
        <div><dt>Peak concurrency</dt><dd>{count(fleet.concurrent_peak)}</dd></div>
        <div><dt>Rounds scored</dt><dd>{count(scored)} <small>of {count(attempts)}</small></dd></div>
        <div><dt>Sandbox compute</dt><dd>${fleet.compute_usd.toFixed(2)}</dd></div>
      </dl>
      <SegmentedControl aria-label="Benchmark task" value={task.id} onValueChange={select} options={tasks.map(t =>
        ({ value: t.id, label: t.label }))} fill />
      <Board key={task.id} task={task} rounds={rounds} />
    </div>
    <div className="cr-reproduce">
      <p>Compute excludes model calls and subscriptions.</p>
      <a className="jump" data-cta="run-benchmark" href="https://github.com/tangle-network/tangle-website/blob/e55459bee5fb6440ba294dbd53764b1cd49524b9/src/data/harness-benchmark.README.md#reproduce">
        Run the benchmark <span aria-hidden="true">↗</span>
      </a>
    </div>
  </>;
}
