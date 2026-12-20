import { useState } from 'react';
import { Lines } from '@tangle-network/charts/react';
import '@tangle-network/charts/react/live.css';
import { SegmentedControl } from '@tangle-network/ui/primitives';
import { Wire } from '@tangle-network/ui/story';
import { toastScore } from '../../data/toast-score';
import type { Harness } from '../../data/harnesses';

type Benchmark = {
  tasks: { id: string; title: string }[];
  agents: { id: string; name: string; harness: string; model: string }[];
  runs: { task: string; agent: string; round: number; score: number; cost_usd?: number; sandbox?: string }[];
};

// A yes/no verdict is not a trajectory. Only join consecutive scores for
// the same task and agent. The toast run has its own units and its own axis.
export default function Scoreboard({ data, harnesses }: { data: Benchmark; harnesses: Harness[] }) {
  const [task, select] = useState(data.tasks[0].id);
  const entries = data.agents.flatMap((agent) => {
    const runs = data.runs.filter(r => r.task === task && r.agent === agent.id && Number.isFinite(r.score))
      .sort((a, b) => a.round - b.round);
    return runs.length ? [{ agent, logo: harnesses.find(h => h.id === agent.harness)?.logo, runs }] : [];
  });
  const series = entries.flatMap(({ agent, runs }, i) => {
    if (runs.length < 2 || runs.some((r, j) => j > 0 && r.round !== runs[j - 1].round + 1)) return [];
    return [{
      name: agent.name, color: i % 2 ? 'var(--iris-7)' : 'var(--teal-7)',
      points: runs.map((r): [number, number] => [r.round, r.score]),
      marker: i % 2 ? 'circle' as const : 'square' as const,
      label: (round: number) => 'Round ' + round,
    }];
  });
  return <>
    <div className="cr-board-header">
      <h2 className="display" id="benchmark-title">Benchmark agents on your code.</h2>
      <p className="lead">Give each agent a fresh copy of the repo. Keep the model fixed and let the agents tackle the same bug.</p>
    </div>
    <div className="cr-board">
      <div className="cr-comparison">
        <SegmentedControl aria-label="Benchmark task" value={task} onValueChange={select}
          options={data.tasks.map(t => ({ value: t.id, label: t.title }))} />
        <svg viewBox="0 0 600 74" preserveAspectRatio="none" aria-hidden="true" data-circuit="">
          {entries.map(({ agent }, i) => {
            const x = 600 * (i + .5) / entries.length;
            return <Wire key={agent.id} d={'M300 0 C300 56 ' + x + ' 15 ' + x + ' 74'} />;
          })}
        </svg>
        <div className="cr-outcomes" aria-live="polite">
          {entries.map(({ agent, logo, runs }) => {
            const run = runs[runs.length - 1];
            return <div key={agent.id}>
              <div className="cr-agent">{logo && <img src={logo} alt="" width="32" height="32" />}{agent.name}</div>
              <span className="cr-verdict">{series.length ? 'Score ' + run.score : run.score ? 'Fixed' : 'Unresolved'}</span>
              {run.cost_usd !== undefined && <span>Prompt cost <b>${run.cost_usd.toFixed(4)}</b></span>}
              <small>{run.sandbox}</small>
            </div>;
          })}
        </div>
        <a className="jump" href="/examples/?example=evals%2Fcompare-harnesses#quickstart-title"
          data-cta="run-benchmark">Run the benchmark <span aria-hidden="true">→</span></a>
      </div>
      <figure className="cr-chart" data-theme="light">
        <figcaption>{series.length ? 'Score by round' : 'OpenCode’s hill climb'}</figcaption>
        {!series.length && <p>Build a toast simulator and change the settings each round to get a better slice.</p>}
        <div className="cr-axes">{series.length ? 'Score' : 'Toast score'}</div>
        <Lines series={series.length ? series : [{ name: 'Toast score', label: (round) => 'Round ' + round,
          points: toastScore, color: 'var(--btn-primary-bg)', marker: 'circle' }]} rows={6}
          axis={String} ticks={series.length ? undefined : [0, 50, 100].map(value => ({ value, label: String(value) }))} />
        <div className="cr-axes">Round</div>
        {!series.length && <a href="/?watch=opencode#terminal" data-cta="watch-climb">Watch the run ↗</a>}
      </figure>
    </div>
  </>;
}
