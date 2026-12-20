import { useState } from 'react';
import { Lines } from '@tangle-network/charts/react';
import '@tangle-network/charts/react/live.css';
import { SegmentedControl } from '@tangle-network/ui/primitives';
import data from '../../data/harness-benchmark.json';
import { toastScores } from '../../data/toast-scores';
import type { Harness } from '../../data/harnesses';

type Run = { task: string; agent: string; round: number; score: number; cost_usd?: number };
type Series = { name: string; logo?: string; points: [number, number][] };
const runs: Run[] = data.runs.filter(r => Number.isFinite(r.score) && Number.isFinite(r.round));
const tasks = data.tasks.filter(t => runs.some(r => r.task === t.id));
const taskLabels: Record<string, string> = { 'cli-flag': 'Flag', 'null-guard': 'Name', timezone: 'UTC day' };
const colors = ['#5f53cc', '#bd5103', '#198169', '#3a6ec3', '#a83877'];

function Plot({ series, axis }: { series: Series[]; axis: string }) {
  return (
    <figure className="job-plot" aria-label={axis + ' by round'}>
      <div className="plot-key">{series.map(({ name, logo }, i) =>
        <span key={name} style={{ color: colors[i % colors.length] }}>
          {logo && <img src={logo} alt="" width="24" height="24" />}{name}
        </span>)}</div>
      <div>{axis}</div>
      <Lines series={series.map(({ name, points }, i) => ({
        name, points, label: (round) => 'Round ' + round, color: colors[i % colors.length], marker: 'circle' as const,
      }))} axis={String} rows={10}
        ticks={axis === 'Toast score' ? [0, 25, 50, 75, 100].map(value => ({ value, label: String(value) })) : undefined} />
      <figcaption>Round</figcaption>
    </figure>
  );
}

export default function Hill({ harnesses }: { harnesses: Harness[] }) {
  const [id, select] = useState(tasks[0].id);
  const selected = tasks.find(t => t.id === id)!;
  const logo = (key: string) => harnesses.find(h => h.id === key)?.logo;
  const series = data.agents.map(agent => {
    const rows = runs.filter(r => r.task === id && r.agent === agent.id).sort((a, b) => a.round - b.round);
    const points = rows.map<[number, number]>(row => [row.round, row.score]);
    return { ...agent, logo: logo(agent.harness || agent.id), points, rows };
  }).filter(s => s.points.length);
  // A single round is a result, never a slope. Keep the uninterrupted run
  // from the terminal available until the campaign has consecutive scores.
  const climbing = series.some(s => s.points.length > 1);
  return (
    <section className="wrap job-benchmark" id="benchmark" aria-labelledby="benchmark-title">
      <div className="job-scene">
        <div className="job-copy">
          <h2 className="display" id="benchmark-title">Benchmark your own task.</h2>
          <p className="lead">Give each agent a fresh sandbox with the same repo, model and prompt. Run your own check on what comes back.</p>
          <a className="jump" href="/examples/?example=evals/compare-harnesses#quickstart-title">
            Open the benchmark code <span aria-hidden="true">→</span>
          </a>
        </div>
        <div className="job-score">
          <SegmentedControl aria-label="Benchmark task" value={id} onValueChange={select}
            options={tasks.map(task => ({ value: task.id, label: taskLabels[task.id] ?? task.title }))} />
          <div aria-live="polite">
            {climbing ? <Plot series={series} axis="Score" /> : (
              <div className="job-results">
                <h3>{selected.title}</h3>
                {series.map(({ id, name, logo, rows: [run] }) => (
                  <div className="job-result" key={id}>
                    {logo && <img src={logo} width="26" height="26" alt="" />}
                    <strong>{name}</strong>
                    <span>{run.score === 1 ? 'Fixed' : run.score === 0 ? 'Unfixed' : run.score}</span>
                    <i />
                    {run.cost_usd != null && <span>{(100 * run.cost_usd).toFixed(2)}¢</span>}
                  </div>
                ))}
                {series.every(s => s.rows[0].cost_usd != null) && <div className="job-subtotal">
                  Prompt costs <b>{(series.reduce((total, s) => total + s.rows[0].cost_usd!, 0) * 100).toFixed(2)}¢</b>
                </div>}
              </div>
            )}
          </div>
        </div>
      </div>
      {!climbing && (
        <div className="job-scene job-flip job-toast">
          <div className="job-copy">
            <h3 className="display">Follow the hill climb.</h3>
            <p className="lead">Keep the sandbox between rounds so the agent can try again. Here, OpenCode tunes a simulated toaster using its last score.</p>
            <a className="jump" href="/?agent=opencode#terminal">Watch OpenCode <span aria-hidden="true">↑</span></a>
          </div>
          <Plot series={[{ name: 'OpenCode', logo: logo('opencode'), points: toastScores }]} axis="Toast score" />
        </div>
      )}
    </section>
  );
}
