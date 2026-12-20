import { useState } from 'react';
import { Lines, type LineSeries } from '@tangle-network/charts/react';
import '@tangle-network/charts/react/live.css';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@tangle-network/ui/primitives';
import { ArrowUpRight, ChevronsRight, SquareTerminal } from 'lucide-react';
import { Wire } from '@tangle-network/ui/story';
import type { Harness } from '../../data/harnesses';
import { story } from '../../data/agent-story';
import { toastScores } from '../../data/toast-score';
import type { BenchmarkData, Measurement } from './records';

const toast: LineSeries = {
  name: 'OpenCode', color: 'var(--btn-primary-bg)', marker: 'circle',
  label: n => `Round ${n}`, points: toastScores,
};
const palette = ['var(--btn-primary-bg)', 'var(--teal-8)', 'var(--orange-8)', 'var(--blue-8)'];
const amount = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 4 });

function Chart({ series, label }: { series: LineSeries[]; label: string }) {
  return <figure aria-label={`${label} by round`}>
    <div>{label}</div>
    <Lines series={series} axis={String} rows={10} format={n => String(Number(n.toFixed(3)))}
      ticks={label === 'Toast score' ? [0, 50, 100].map(value => ({ value, label: String(value) })) : undefined} />
    <div>Round</div>
  </figure>;
}

function Selector({ values, labels, selected, onChange, name }: {
  values: string[]; labels: Record<string, string>; selected: string; onChange: (id: string) => void; name: string;
}) {
  if (values.length < 2) return <strong>{labels[selected] ?? selected}</strong>;
  return <Select value={selected} onValueChange={onChange}>
    <SelectTrigger size="lg" aria-label={name}><SelectValue>{labels[selected] ?? selected}</SelectValue></SelectTrigger>
    <SelectContent data-theme="website">
      {values.map(id => <SelectItem key={id} value={id}>{labels[id] ?? id}</SelectItem>)}
    </SelectContent>
  </Select>;
}

function SingleRound({ runs, data, harnesses }: { runs: Measurement[]; data: BenchmarkData; harnesses: Harness[] }) {
  const pair = runs.length === 2;
  return <>
    {pair && <svg data-circuit="" className="wb-split" viewBox="0 0 400 60" preserveAspectRatio="none" aria-hidden="true">
      <Wire d="M196 0 C196 34 96 20 96 60" variant="bundle" />
      <Wire d="M204 0 C204 34 304 20 304 60" variant="bundle" />
    </svg>}
    <div className="wb-comparison">
      {runs.map(row => {
        const agent = harnesses.find(h => h.id === row.agent);
        const binary = ['cli-flag', 'null-guard', 'timezone'].includes(row.task);
        return <div key={row.agent}>
          <span>{agent && <img src={agent.logo} alt="" width="23" height="23" />}{data.agents[row.agent] ?? row.agent}</span>
          <b>{binary ? (row.score === 1 ? 'Fixed' : 'Unresolved') : `Score ${row.score}`}</b>
          {row.cost_usd != null && <span>{amount.format(row.cost_usd)}</span>}
        </div>;
      })}
    </div>
  </>;
}

function Comparison({ data, harnesses }: { data: BenchmarkData; harnesses: Harness[] }) {
  const tasks = [...new Set(data.runs.map(r => r.task))];
  const [task, setTask] = useState(tasks[0]);
  const runs = data.runs.filter(r => r.task === task);
  const agents = [...new Set(runs.map(r => r.agent))];
  const [chosen, setChosen] = useState<string>();
  const focus = chosen && agents.includes(chosen) ? chosen : agents[0];
  const series = agents.map((id, i): LineSeries => ({
    name: data.agents[id] ?? id, color: palette[i % palette.length], marker: 'circle',
    label: n => `Round ${n}`,
    points: runs.filter(r => r.agent === id).sort((a, b) => a.round - b.round).map(r => [r.round, r.score]),
  }));
  const long = series.some(s => s.points.length > 1);
  const crowded = series.length > palette.length;
  return <div className="wb-figure wb-compare">
    <h3>Compare agents</h3>
    <Selector values={tasks} labels={data.tasks} selected={task} onChange={setTask} name="Benchmark task" />
    {long ? <>
      {crowded ? <Selector values={agents} labels={data.agents} selected={focus} onChange={setChosen} name="Agent" /> :
        <div className="wb-legend">{series.map(s => <span key={s.name} style={{ borderColor: s.color }}>{s.name}</span>)}</div>}
      <Chart series={crowded ? [series[agents.indexOf(focus)]] : series} label="Score" />
    </> : <>
      <SingleRound runs={runs} data={data} harnesses={harnesses} />
      <p className="wb-baseline">Round {runs[0].round}{runs.every(r => r.cost_usd != null) && ' · Cost per prompt'}</p>
    </>}
    <a className="jump" href="/examples/?example=evals/compare-harnesses#quickstart-title">Open the benchmark code <ArrowUpRight size={17} /></a>
  </div>;
}

export default function Benchmarks({ benchmark, harnesses }: { benchmark: BenchmarkData | null; harnesses: Harness[] }) {
  return <section id="benchmark" className="wb-benchmarks" aria-labelledby="climb-title">
    <div className="wb-words">
      <h2 className="display" id="climb-title">Benchmark your own task.</h2>
      <p>Start each agent in a fresh sandbox with the same prompt. For a hill climb, send the score back with each attempt.</p>
    </div>
    <div className="wb-charts">
      {benchmark && <Comparison data={benchmark} harnesses={harnesses} />}
      <div className="wb-figure">
        <div className="wb-chart-title">
          <h3>Improve the toast</h3>
          <span><img src="/images/harness/opencode.svg" alt="" width="22" height="22" />OpenCode</span>
        </div>
        <p>{story.opencode.prompt}</p>
        <Chart series={[toast]} label="Toast score" />
        <a className="jump" href="/?agent=opencode#use-cases"><SquareTerminal size={17} />Watch the climb <ChevronsRight size={16} /></a>
      </div>
    </div>
  </section>;
}
