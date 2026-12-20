import { useState, type ComponentProps } from 'react';
import { Lines } from '@tangle-network/charts/react';
import '@tangle-network/charts/react/live.css';
import { SegmentedControl } from '@tangle-network/ui/primitives';
import { Wire } from '@tangle-network/ui/story';
import { toastScore } from '../../data/toast-score';
import type { Harness } from '../../data/harnesses';

type Benchmark = {
  tasks: { id: string; title: string; prompt: string }[];
  agents: { id: string; name: string; harness: string; model: string }[];
  runs: { task: string; agent: string; round: number; score: number; cost_usd?: number; sandbox?: string }[];
};

type Series = ComponentProps<typeof Lines>['series'];
const palette = ['var(--btn-primary-bg)', 'var(--teal-7)', 'var(--amber-6)', 'var(--iris-5)'];
const roundLabel = (round: number) => 'Round ' + round;
const toast: Series = [{ name: 'Toast score', label: roundLabel, points: toastScore, color: palette[0], marker: 'circle' }];
const shortNames: Record<string, string> = { 'cli-flag': 'Flags', 'null-guard': 'Names', timezone: 'Dates' };
function taskOption(value: string, title: string) {
  const short = shortNames[value];
  return { value, label: short ? <>
    <span className="cr-task-full">{title}</span>
    <span className="cr-task-short">{short}</span>
  </> : title };
}

// One observation is a verdict. Only join consecutive scores from the same task
// and agent. Until a task has follow-up rounds, offer the separate toast run.
function results(data: Benchmark, task: string) {
  const series: Series = [];
  const entries = data.agents.flatMap((agent, i) => {
    const runs = data.runs.filter(r => r.task === task && r.agent === agent.id && Number.isFinite(r.score))
      .sort((a, b) => a.round - b.round);
    if (!runs.length) return [];
    const color = palette[i % palette.length];
    if (runs.length > 1 && runs.every((r, j) => !j || r.round === runs[j - 1].round + 1)) {
      series.push({
        name: agent.name, color, points: runs.map(r => [r.round, r.score]),
        marker: i % 2 ? 'square' : 'circle', label: roundLabel,
      });
    }
    return [{ agent, run: runs[runs.length - 1], color }];
  });
  return { series, entries };
}

function Chart({ series, title, isToast }: { series: Series; title: string; isToast?: boolean }) {
  return <figure className="cr-chart" data-theme="website" aria-label={title + ' by round'}>
    <figcaption>{title}</figcaption>
    <Lines series={series} rows={10} axis={String}
      ticks={isToast ? [0, 25, 50, 75, 100].map(value => ({ value, label: String(value) })) : undefined} />
    <div className="cr-axes">Round</div>
  </figure>;
}

export default function Scoreboard({ data, harnesses }: { data: Benchmark; harnesses: Harness[] }) {
  const measured = data.tasks.find(t => results(data, t.id).series.length > 0);
  const [task, select] = useState(measured?.id ?? data.tasks[0]?.id ?? '');
  const options = data.tasks.map(t => taskOption(t.id, t.title));
  const { series, entries } = results(data, task);
  const opencode = harnesses.find(h => h.id === 'opencode');
  const selected = data.tasks.find(t => t.id === task);
  const models = [...new Set(entries.map(e => e.agent.model).filter(Boolean))];
  return <>
    <div className="cr-board-header">
      <h2 className="display" id="benchmark-title">Benchmark agents on your code.</h2>
      <p className="lead">Give each agent the same task in a fresh sandbox. Keep the model fixed to see what changes when you switch agents.</p>
    </div>
    {selected && <div className="cr-matrix" data-circuit="">
      <SegmentedControl aria-label="Benchmark task" value={selected.id} onValueChange={select} options={options} fill />
      <div className="cr-board" aria-live="polite">
        <div className="cr-brief">
          <h3>{selected.title}</h3>
          <p>{selected.prompt}</p>
          {series.length > 0 && <div className="cr-legend">
            {series.map(({ name, color }) => <span key={name}><i style={{ backgroundColor: color }} />{name}</span>)}
          </div>}
          <a className="jump" href="/examples/?example=evals%2Fcompare-harnesses#quickstart-title" data-cta="run-benchmark">
            Run the benchmark <span aria-hidden="true">→</span>
          </a>
        </div>
        {series.length > 0
          ? <Chart series={series} title="Score" />
          : <div className="cr-comparison">
            {models.length === 1 && <div className="cr-model">{models[0]}</div>}
            <svg viewBox="0 0 600 64" preserveAspectRatio="none" aria-hidden="true">
              {entries.map(({ agent }, i) => {
                const x = 600 * (i + .5) / entries.length;
                return <Wire key={agent.id} d={'M300 0 C300 56 ' + x + ' 8 ' + x + ' 64'} />;
              })}
            </svg>
            <div className="cr-outcomes">
              {entries.map(({ agent, run }) => {
                const logo = harnesses.find(h => h.id === agent.harness)?.logo;
                return <div key={agent.id}>
                  <div className="cr-agent">{logo && <img src={logo} alt="" width="32" height="32" />}{agent.name}</div>
                  {models.length > 1 && <small>{agent.model}</small>}
                  <span className="cr-verdict">{run.score === 1 ? 'Fixed' : run.score === 0 ? 'Unresolved' : 'Score ' + run.score}</span>
                  {typeof run.cost_usd === 'number' && <span>Prompt cost <b>${run.cost_usd.toFixed(4)}</b></span>}
                  {run.sandbox && <small>{run.sandbox}</small>}
                </div>;
              })}
            </div>
          </div>}
      </div>
    </div>}
    {!measured && <article className="cr-row cr-reverse cr-climb">
      <div className="cr-prose">
        <h3>Run a hill climb.</h3>
        <p>Send each score back to the agent in the same sandbox. It can change one thing and try again.</p>
        <blockquote>Use your evolve skill. Build a hill-climbing loop that makes the perfect toast.</blockquote>
        <a className="jump" href="/?watch=opencode#terminal" data-cta="watch-climb">
          {opencode && <img src={opencode.logo} alt="" width="24" height="24" />}
          Watch OpenCode <span aria-hidden="true">→</span>
        </a>
      </div>
      <Chart series={toast} title="Toast score" isToast />
    </article>}
  </>;
}
