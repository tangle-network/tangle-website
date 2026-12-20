import { useState } from 'react';
import { Lines } from '@tangle-network/charts/react';
import '@tangle-network/charts/react/live.css';
import { SegmentedControl } from '@tangle-network/ui/primitives';
import type { Harness } from '../../data/harnesses';
import { scores } from '../../data/toast-score';

type Label = string | { id: string; label?: string; name?: string; title?: string };
type Run = { task: string; agent: string; round: number; score: number };
export type BenchmarkData = { tasks: Label[]; agents: Label[]; runs: Run[]; measured: string; source: string };
const key = (label: Label) => typeof label === 'string' ? label : label.id;
const name = (label: Label) => typeof label === 'string' ? label : label.name ?? label.title ?? label.label ?? label.id;
const palette = ['var(--btn-primary-bg)', 'var(--teal-10)', 'var(--orange-10)', 'var(--pink-10)', 'var(--blue-10)', 'var(--cyan-10)'];

export default function Hill({ benchmark, agents }: { benchmark?: BenchmarkData; agents: Harness[] }) {
  const tasks = benchmark?.tasks.filter(task => benchmark.runs.some(r => r.task === key(task) && Number.isFinite(r.score))) ?? [];
  const [task, choose] = useState(tasks.length ? key(tasks[0]) : 'toast');
  // Until the multi-agent measurement is available the only continuous series here
  // comes from the OpenCode recording. It has its own units, never a comparison.
  const labels = tasks.length ? benchmark!.agents : ['opencode'];
  const series = labels.map((label, i) => {
    const h = agents.find(agent => agent.id === key(label) || agent.name === name(label));
    const points: [number, number][] = tasks.length ? benchmark!.runs
      .filter(r => r.task === task && r.agent === key(label) && Number.isFinite(r.score) && Number.isFinite(r.round))
      .sort((a, b) => a.round - b.round).map(r => [r.round, r.score]) : scores;
    return { name: h?.name ?? name(label), logo: h?.logo, points, label: (round: number) => 'Round ' + round,
      color: palette[i % palette.length], marker: 'circle' as const };
  }).filter(row => row.points.length);
  const values = series.flatMap(s => s.points.map(p => p[1]));
  const low = Math.min(0, ...values);
  const high = tasks.length ? Math.max(...values) : 100;
  const ticks = [low, (low + high) / 2, high].map(value => ({ value, label: String(+value.toPrecision(3)) }));

  return <section id="benchmark" className="benchmark" aria-labelledby="bench-title">
    <div className="site-wrap">
      <div className="dialogue">
        <h2 id="bench-title" className="scene-title">{tasks.length ? 'Which agent climbs fastest?' : 'Run a hill climb.'}</h2>
        {!tasks.length && <p>Give your agent a goal and a way to score each try. Here, OpenCode tunes a toaster in a Tangle sandbox.</p>}
        <a className="mk-btn mk-primary" href="/benchmarks/" data-cta="benchmarks" data-track="benchmarks">Explore benchmarks</a>
      </div>
      <figure className="chartboard" data-theme="website" aria-labelledby="score-title">
        {tasks.length > 1 && <SegmentedControl aria-label="Task" value={task} onValueChange={choose}
          options={tasks.map(t => ({ value: key(t), label: name(t) }))} />}
        <figcaption id="score-title">{tasks.length ? name(tasks.find(t => key(t) === task)!) : 'Perfect toast'}</figcaption>
        <ul>
          {series.map(s => <li key={s.name} style={{ borderColor: s.color }}>
            {s.logo && <img width="24" height="24" src={s.logo} alt="" loading="lazy" />}{s.name}
          </li>)}
        </ul>
        <div className="axis">{tasks.length ? 'Score' : 'Toast score'}</div>
        <Lines series={series} rows={7} axis={String} ticks={ticks} />
        <div className="axis">Round</div>
      </figure>
    </div>
  </section>;
}
