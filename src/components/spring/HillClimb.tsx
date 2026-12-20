import { useMemo, useState } from 'react';
import { Lines } from '@tangle-network/charts/react';
import { Button, SegmentedControl } from '@tangle-network/ui/primitives';
import '@tangle-network/charts/react/live.css';
import { toastTask, type Entry, type Measurements, type Run } from '../../data/hill-climb';
import type { Harness } from '../../data/harnesses';

const colors = ['iris', 'amber', 'green', 'plum', 'blue', 'red'];

function names(items: Entry[]) {
  return new Map(items.map(item => typeof item === 'string' ? [item, item] : [item.id, item.title ?? item.name ?? item.label ?? item.id]));
}

function Task({ data, value, onChange }: { data: Measurements; value: string; onChange: (id: string) => void }) {
  const tasks = names(data.tasks);
  const ids = [...new Set(data.runs.map(r => r.task))];
  const short: Record<string, string> = { 'cli-flag': 'CLI flag', 'null-guard': 'Name', timezone: 'UTC day' };
  return <>
    {ids.length > 1 && <SegmentedControl aria-label="Benchmark task" value={value} onValueChange={onChange}
      options={ids.map(id => ({ value: id, label: short[id] ?? tasks.get(id) ?? id }))} />}
    <strong>{tasks.get(value) ?? value}</strong>
  </>;
}

function displayCost(usd: number) {
  return Number((100 * usd).toPrecision(3)) + '¢';
}

function Observations({ runs, bugs, label }: {
  runs: Run[]; bugs: boolean; label: (id: string) => React.ReactNode;
}) {
  return <ul className="observations">
    {runs.map(run => <li key={run.agent}>
      {label(run.agent)}
      <span>{bugs ? (run.score === 1 ? 'Fixed' : 'Unfixed') : 'Score ' + run.score}</span>
      {run.cost_usd != null && <span aria-label={'Prompt cost ' + displayCost(run.cost_usd)}>{displayCost(run.cost_usd)}</span>}
    </li>)}
  </ul>;
}

function Plot({ runs, label }: { runs: Run[]; label: (id: string) => React.ReactNode }) {
  const ids = [...new Set(runs.map(run => run.agent))];
  const [chosen, setChosen] = useState(ids.slice(0, colors.length));
  const color = (index: number) => 'var(--' + colors[index] + '-11)';
  const series = chosen.map((id, i) => ({
    name: id,
    points: runs.filter(run => run.agent === id).map(run => [run.round, run.score] as [number, number]).sort((a, b) => a[0] - b[0]),
    label: (round: number) => 'Round ' + round, color: color(i), marker: 'circle' as const,
  }));
  return <>
    <div className="sp-key">{ids.map(id => {
      const index = chosen.indexOf(id);
      const key = <><i style={{ backgroundColor: index < 0 ? undefined : color(index) }} />{label(id)}</>;
      return ids.length === 1 ? <span key={id}>{key}</span> : <Button key={id} variant="outline"
        aria-pressed={index >= 0} disabled={index >= 0 && chosen.length === 1} onClick={() => {
          if (index < 0) setChosen([...chosen, id].slice(-colors.length));
          else setChosen(chosen.filter(value => value !== id));
        }}>{key}</Button>;
    })}</div>
    <div>Score</div>
    <Lines series={series} rows={10} axis={String} />
    <div>Round</div>
  </>;
}

function climbs(runs: Run[]) {
  const starts = new Map<string, number>();
  const tasks = new Set<string>();
  for (const run of runs) {
    const pair = JSON.stringify([run.task, run.agent]);
    if (!starts.has(pair)) starts.set(pair, run.round);
    else if (starts.get(pair) !== run.round) tasks.add(run.task);
  }
  return tasks;
}

export default function HillClimb({ data, harnesses }: { data: Measurements; harnesses: Harness[] }) {
  const measured = useMemo(() => climbs(data.runs), [data.runs]);
  const multi = measured.size > 0;
  const [task, setTask] = useState<string>(() => measured.values().next().value ?? data.runs[0].task);
  const runs = data.runs.filter(run => run.task === task);
  const plotted = measured.has(task);
  const agents = names([...toastTask.agents, ...data.agents]);
  const logos = new Map(harnesses.map(agent => [agent.id, agent.logo]));
  function label(id: string) {
    const logo = logos.get(id);
    return <span className="sp-agent">{logo && <img src={logo} alt="" />}{agents.get(id) ?? id}</span>;
  }
  // The bug-fix dataset has one verdict per agent and no subsequent rounds. Keep that evidence
  // separate from the recorded toast climb until a task has multiple measured attempts.
  const picker = <Task data={data} value={task} onChange={setTask} />;
  return <div id="benchmark" className="duet">
    <div className="aside">
      <h3>Benchmark your agents.</h3>
      <p>Give each agent the same task in a fresh sandbox. Score the work, then feed the result back for another try.</p>
      {!multi && <div className="first-try" data-theme="light">
        <div className="first-heading">First try <span>Prompt cost</span></div>
        {picker}
        <Observations runs={runs} label={label} bugs={runs.every(r => r.score === 1 || r.score === 0)} />
      </div>}
      <a className="mk-btn mk-primary" href="/benchmarks/" data-track="explore-benchmarks">Explore benchmarks →</a>
    </div>
    <figure className="hill" data-theme="light" aria-label={plotted || !multi ? 'Score by round' : 'Task results'}>
      <figcaption>{multi ? picker : <>
        <span className="task-stamp" data-agent="opencode" aria-hidden="true" />Make the perfect toast
      </>}</figcaption>
      {plotted || !multi ? <Plot key={plotted ? task : "toast"} runs={plotted ? runs : toastTask.runs} label={label} />
        : <Observations runs={runs} label={label} bugs={false} />}
      {!multi && <a className="toast-replay" href="/?run=opencode#agents" data-track="toast-replay">Watch OpenCode make toast →</a>}
    </figure>
  </div>;
}
