import { useState } from 'react';
import { Lines, type LineSeries } from '@tangle-network/charts/react';
import '@tangle-network/charts/react/live.css';
import { SegmentedControl } from '@tangle-network/ui/primitives';
import { ChevronRight } from 'lucide-react';
import { evolveRun } from '../../data/benchmark';
import type { Harness } from '../../data/harnesses';
import { story } from '../../data/agent-story';
import { toastScores } from '../../data/toast-score';
import type { BenchmarkData } from './records';

const sample: BenchmarkData = {
  tasks: { toast: 'Toast simulator' }, agents: { opencode: 'OpenCode' },
  runs: toastScores.map(([round, score]) => ({ task: 'toast', agent: 'opencode', round, score })),
};

const seriesColors = ['var(--btn-primary-bg)', 'var(--teal-10)', 'var(--orange-10)', 'var(--blue-10)'];

export default function Benchmarks({ benchmark, harnesses }: { benchmark: BenchmarkData | null; harnesses: Harness[] }) {
  const data = benchmark ?? sample;
  const tasks = [...new Set(data.runs.map(r => r.task))];
  const [task, setTask] = useState(tasks[0]);
  const runs = data.runs.filter(r => r.task === task);
  const agents = [...new Set(runs.map(r => r.agent))];
  const [chosen, setChosen] = useState<string>();
  const focus = chosen && agents.includes(chosen) ? chosen : agents[0];
  const series = agents.map((id, i): LineSeries => ({
    name: data.agents[id] ?? id, color: seriesColors[i % seriesColors.length], marker: 'circle',
    label: n => `Round ${n}`,
    points: runs.filter(r => r.agent === id).sort((a, b) => a.round - b.round).map(r => [r.round, r.score]),
  }));
  const shown = series.length > seriesColors.length ? [series[agents.indexOf(focus)]] : series;

  return <section id="benchmark" className="wb-benchmarks" aria-labelledby="climb-title">
    <div className="wb-words">
      <h2 className="display" id="climb-title">Which agent improves with each round?</h2>
      <p>Give agents the same task in separate sandboxes. Let each one try again with the score from its last attempt.</p>
      {benchmark
        ? <SegmentedControl value={task} onValueChange={setTask} aria-label="Benchmark task"
            options={tasks.map(id => ({ value: id, label: data.tasks[id] ?? id }))} />
        : <blockquote>{story.opencode.prompt}</blockquote>}
      <a className="jump" href={benchmark ? '/benchmarks/' : '/?agent=opencode#watch'}>{benchmark ? 'Explore benchmarks' : 'Watch the climb'}<ChevronRight size={16} /></a>
    </div>
    <div className="wb-figure" data-theme="website">
      <div className="wb-chart-title">
        <h3>{data.tasks[task] ?? task}</h3>
        <div className="wb-legend">
          {agents.map((id, i) => {
            const h = harnesses.find(h => h.id === id || h.name === data.agents[id]);
            const label = <>{h && <img src={h.logo} alt="" width="22" height="22" />}{h?.name ?? data.agents[id] ?? id}</>;
            return agents.length > seriesColors.length
              ? <button key={id} type="button" aria-pressed={id === focus} onClick={() => setChosen(id)}>{label}</button>
              : <span key={id} style={{ borderColor: series[i].color }}>{label}</span>;
          })}
        </div>
      </div>
      <figure aria-label={`${data.tasks[task] ?? task} score by round`}>
        <div>{benchmark ? 'Score' : 'Toast score'}</div>
        <Lines series={shown} axis={String} rows={9} format={n => String(Number(n.toFixed(3)))}
          ticks={benchmark ? undefined : [0, 50, 100].map(value => ({ value, label: String(value) }))} />
        <div>Round</div>
      </figure>
      {!benchmark && <a className="wb-result" href="/runs/five-agents/">
        <strong>Speed up <span>bench/parse.js</span></strong>
        {evolveRun.outcomes.map(({ agent, measure }) =>
          <span key={agent.id}><img src={agent.logo} alt="" width="23" height="23" />{agent.name}<b>{measure?.result}</b></span>)}
        <ChevronRight size={18} />
      </a>}
    </div>
  </section>;
}
