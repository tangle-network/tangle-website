import { useState } from 'react';
import { Lines, type LineSeries } from '@tangle-network/charts/react';
import '@tangle-network/charts/react/live.css';
import { SegmentedControl } from '@tangle-network/ui/primitives';
import { evolveRun } from '../../data/benchmark';
import { story } from '../../data/agent-story';
import { GRID_RUN } from '../../data/harnesses';
import { toastScores } from '../../data/toast-scores';

type Entry = string | { id: string; name?: string; label?: string; title?: string; prompt?: string; logo?: string };
type RecordSet = {
  tasks: Entry[];
  agents: Entry[];
  runs: { task: string; agent: string; round: number; score: number }[];
  measured?: string;
  source?: string;
};
const byId = (item: Entry) => typeof item === 'string' ? item : item.id;
const name = (item: Entry) => typeof item === 'string' ? item : item.name ?? item.label ?? item.title ?? item.id;
const [file] = Object.values(import.meta.glob<RecordSet>('../../data/harness-benchmark.json', { eager: true, import: 'default' }));
const fallback: RecordSet = {
  tasks: [{ id: 'toast', name: 'Perfect toast', prompt: story.opencode.prompt }],
  agents: [{ id: 'opencode', name: 'OpenCode', logo: '/images/harness/opencode.svg' }],
  runs: toastScores.map(([round, score]) => ({ task: 'toast', agent: 'opencode', round, score })),
};
const data = file?.runs?.length ? file : fallback;
const runs = data.runs.filter(r => Number.isFinite(r.round) && Number.isFinite(r.score));
const tasks = data.tasks.filter(t => runs.some(r => r.task === byId(t)));
const colors = ['var(--btn-primary-bg)', 'var(--surface-success-text)', 'var(--surface-warning-text)', 'var(--surface-danger-text)'];

export default function Climb() {
  const [task, setTask] = useState(byId(tasks[0]));
  const active = tasks.find(t => byId(t) === task)!;
  const agents = data.agents.filter(a => runs.some(r => r.task === task && r.agent === byId(a)));
  const series: LineSeries[] = agents.map((a, i) => ({
    name: name(a), marker: 'circle', color: colors[i % colors.length],
    label: n => 'Round ' + n,
    points: runs.filter(r => r.task === task && r.agent === byId(a))
      .sort((a, b) => a.round - b.round).map(r => [r.round, r.score]),
  }));
  return <section id="benchmark" className="ow-climb wrap" aria-labelledby="climb-title" data-cta-placement="benchmark">
    <article className="ow-product" data-bay data-device="climb">
      <div className="ow-copy">
        <h2 id="climb-title" className="display">Benchmark agents on your task.</h2>
        <p>Give each agent its own copy of your project. Let it try a change, score the result and keep the best version for the next round.</p>
        <a className="mk-btn mk-primary" href={GRID_RUN} data-track="use-case-benchmark">Watch a benchmark</a>
      </div>
      <figure className="ow-chart" data-plug="climb" data-theme="website" aria-label={name(active) + ' score by round'}>
        {tasks.length > 1 && <SegmentedControl value={task} onValueChange={setTask} aria-label="Benchmark task"
          options={tasks.map(t => ({ value: byId(t), label: name(t) }))} />}
        <blockquote>{typeof active !== 'string' && active.prompt ? active.prompt : name(active)}</blockquote>
        <div className="ow-legend">{agents.map((a,i) => <strong key={byId(a)} style={{color: series[i].color}}>
          {typeof a !== 'string' && a.logo && <img width="22" height="22" src={a.logo} alt="" />}{name(a)}
        </strong>)}</div>
        <span>{data === fallback ? 'Toast score' : 'Score'}</span>
        <Lines series={series} rows={6} axis={String} ticks={data === fallback ? [0, 50, 100].map(value => ({ value, label: String(value) })) : undefined} />
        <span>Round</span>
      </figure>
    </article>
    {data === fallback && <div className="ow-race" data-bay data-device="race">
      <div className="ow-result" data-plug="race">
        <blockquote>{evolveRun.task.text}</blockquote>
        <div className="ow-outcomes">
          {evolveRun.outcomes.map(({agent, measure, sandboxId}) =>
            <div key={agent.id}>
              <strong><img src={agent.logo} width="26" height="26" alt="" />{agent.name}</strong>
              <b>{measure?.result}</b>
              <span>{sandboxId}</span>
            </div>)}
        </div>
      </div>
    </div>}
  </section>;
}
