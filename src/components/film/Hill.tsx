import { useState } from 'react';
import { Lines } from '@tangle-network/charts/react';
import '@tangle-network/charts/react/live.css';
import { SegmentedControl } from '@tangle-network/ui/primitives';
import { Wire } from '@tangle-network/ui/story';
import type { Harness } from '../../data/harnesses';
import { scores } from '../../data/toast-score';

type Label = string | { id: string; label?: string; name?: string; title?: string };
type Run = { task: string; agent: string; round: number; score: number; sandbox?: string; cost_usd?: number };
export type BenchmarkData = { tasks: Label[]; agents: Label[]; runs: Run[]; measured: string; source: string };
const key = (label: Label) => typeof label === 'string' ? label : label.id;
const name = (label: Label) => typeof label === 'string' ? label : label.name ?? label.title ?? label.label ?? label.id;
const palette = ['var(--btn-primary-bg)', 'var(--teal-10)', 'var(--orange-10)', 'var(--pink-10)', 'var(--blue-10)'];
const short: Record<string, string> = { 'cli-flag': 'CLI flag', 'null-guard': 'Name', timezone: 'UTC day' };

type Series = { name: string; logo?: string; points: [number, number][] };

function Plot({ series, toast }: { series: Series[]; toast?: boolean }) {
  const values = series.flatMap(s => s.points.map(p => p[1]));
  const low = Math.min(0, ...values);
  const high = toast ? 100 : Math.max(...values);
  const ticks = low === high ? undefined : [low, (low + high) / 2, high].map(value => ({
    value, label: String(+value.toPrecision(3)),
  }));
  const lines = series.map((line, i) => ({
    ...line, label: (round: number) => 'Round ' + round,
    color: palette[i % palette.length], marker: 'circle' as const,
  }));
  return <>
    <ul>
      {lines.map(s => <li key={s.name} style={{ borderColor: s.color }}>
        {s.logo && <img width="24" height="24" src={s.logo} alt="" loading="lazy" />}{s.name}
        <span className="sr-only">{s.points.map(([x, y]) => 'Round ' + x + ', score ' + y).join('. ')}</span>
      </li>)}
    </ul>
    <div className="axis">{toast ? 'Toast score' : 'Score'}</div>
    <Lines series={lines} rows={12} axis={String} ticks={ticks} />
    <div className="axis">Round</div>
  </>;
}

export default function Hill({ benchmark, agents }: { benchmark: BenchmarkData; agents: Harness[] }) {
  const tasks = benchmark.tasks.filter(t => benchmark.runs.some(run => run.task === key(t) && Number.isFinite(run.score)));
  const [task, choose] = useState(tasks.length ? key(tasks[0]) : '');
  const series = benchmark.agents.map(label => {
    const h = agents.find(agent => agent.id === key(label) || agent.name === name(label));
    const rows = benchmark.runs.filter(r => r.task === task && r.agent === key(label)
      && Number.isFinite(r.score) && Number.isFinite(r.round)).sort((a, b) => a.round - b.round);
    const points: [number, number][] = rows.map(r => [r.round, r.score]);
    return { name: h?.name ?? name(label), logo: h?.logo, rows, points };
  }).filter(s => s.rows.length);
  // The bug fixes have one binary observation per agent and task. Only show a
  // trajectory when there are multiple rounds on the same task and agent.
  const binary = benchmark.source.endsWith('/compare-harnesses.json');
  const multi = series.some(s => new Set(s.rows.map(r => r.round)).size > 1);
  const opencode = agents.find(agent => agent.id === 'opencode');
  return <section id="benchmark" className="benchmark" aria-labelledby="bench-title">
    <div className="summit">
      <div className="summit-landscape" data-circuit="" aria-hidden="true">
        <img src="/images/film/summit.webp" width="1672" height="941" loading="lazy" alt="" />
        <svg viewBox="0 0 1672 941" fill="none">
          <Wire d="M64 789 Q175 754 290 735 T500 687 Q592 642 780 620 L1030 583 Q1120 569 1264 549
            C1335 540 1346 520 1268 505 Q1203 489 1280 472 L1381 439 Q1425 426 1407 407" />
        </svg>
        <span id="summit-feed" />
        <span id="summit-peak" />
      </div>
      <h2 id="bench-title" className="scene-title">Run a hill climb.</h2>
    </div>
    <div className="site-wrap">
      <article className="sequence" id="climb">
        <div className="dialogue">
          <p>Give your agent a way to score each try. Here OpenCode built a toast simulator and ran it over and over in the same sandbox.</p>
          <a className="mk-btn mk-primary" href="/?watch=opencode#terminal" data-cta="watch-climb">Watch OpenCode</a>
        </div>
        <figure className="chartboard" data-theme="website" aria-labelledby="score-title">
          <figcaption id="score-title">Make perfect toast</figcaption>
          <Plot series={[{ name: 'OpenCode', logo: opencode?.logo, points: scores }]} toast />
        </figure>
      </article>

      {series.length > 0 && <article className="sequence" id="comparison">
        <div className="dialogue">
          <h2 className="scene-title">Compare agents on the same task.</h2>
          <p>{binary ? 'Keep the model the same. Give each agent a fresh copy of the repo.' :
            'Run each agent in a separate sandbox with the same starting files.'}</p>
          <a className="mk-btn mk-primary" href={binary ? '/examples/?example=evals/compare-harnesses#quickstart-title' : '/benchmarks/'}
            data-cta="benchmarks" data-track="benchmarks">{binary ? 'Get the code' : 'Explore benchmarks'}</a>
        </div>
        <div className="chartboard taskboard" data-theme="website">
          <SegmentedControl value={task} onValueChange={choose} size="lg" aria-label="Benchmark task"
            options={tasks.map(t => ({ value: key(t), label: short[key(t)] ?? name(t) }))} />
          <h3>{name(tasks.find(t => key(t) === task)!)}</h3>
          {multi ? <Plot key={task} series={series} /> :
            <dl aria-live="polite">
              {series.map(s => {
                const row = s.rows[0];
                return <div key={s.name}>
                  <dt>{s.logo && <img src={s.logo} alt="" width="30" height="30" loading="lazy" />}{s.name}</dt>
                  <dd>
                    <strong>{binary ? (row.score === 1 ? 'Fixed' : 'Unresolved') : 'Score ' + row.score}</strong>
                    <span>Round {row.round}</span>
                    {row.cost_usd != null && <span>Prompt ${row.cost_usd.toFixed(4)}</span>}
                  </dd>
                </div>;
              })}
            </dl>}
        </div>
      </article>}
    </div>
  </section>;
}
