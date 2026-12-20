import { useState } from 'react';
import { Lines, type LineSeries } from '@tangle-network/charts/react';
import '@tangle-network/charts/react/live.css';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@tangle-network/ui/primitives';
import benchmark from '../../data/harness-benchmark.json';
import { story } from '../../data/agent-story';
import type { Harness } from '../../data/harnesses';
import { toastScores } from '../../data/toast-scores';

type Entry = string | { id: string; name?: string; title?: string; prompt?: string; harness?: string; logo?: string };
type Sample = { task: string; agent: string; round: number; score: number; sandbox?: string; cost_usd?: number };
const id = (item: Entry) => typeof item === 'string' ? item : item.id;
const name = (item: Entry) => typeof item === 'string' ? item : item.name ?? item.title ?? item.id;
const prompt = (item: Entry) => typeof item === 'string' ? item : item.prompt ?? name(item);
const harness = (item: Entry) => typeof item === 'string' ? item : item.harness ?? item.id;
const runs: Sample[] = benchmark.runs.filter(r => Number.isFinite(r.round) && Number.isFinite(r.score));
const tasks: Entry[] = benchmark.tasks.filter(t => runs.some(r => r.task === id(t)));
const palette = ['var(--btn-primary-bg)', 'var(--iris-6)', 'var(--amber-8)', 'var(--mauve-7)'];
const price = new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD', minimumFractionDigits: 4});

// Only the recorded one-turn bug fixes have binary scores. Never connect different tasks as rounds.
function verdict(task: string, score: number) {
  if (['cli-flag', 'null-guard', 'timezone'].includes(task) && (score === 0 || score === 1)) {
    return score === 1 ? 'Fixed' : 'Unresolved';
  }
  return 'Score ' + score;
}

function Rounds({series, toast = false}: {series: LineSeries[]; toast?: boolean}) {
  return <div className="ow-rounds">
    <span>{toast ? 'Toast score' : 'Score'}</span>
    <Lines series={series} rows={9} axis={String} ticks={toast ? [0, 50, 100].map(value => ({ value, label: String(value) })) : undefined} />
    <span>Round</span>
  </div>;
}

function Compare({harnesses}: {harnesses: Harness[]}) {
  const [task, setTask] = useState(id(tasks[0]));
  const active = tasks.find(t => id(t) === task)!;
  const entries = benchmark.agents.flatMap((a: Entry) => {
    const points = runs.filter(r => r.task === task && r.agent === id(a)).sort((a, b) => a.round - b.round);
    const logo = (typeof a !== 'string' && a.logo) || harnesses.find(h => h.id === harness(a))?.logo;
    return points.length ? [{agent:a, points, logo, last:points[points.length - 1]}] : [];
  });
  const multi = entries.some(e => e.points.length > 1);
  return <article className="ow-product" data-bay data-device="compare">
    <div className="ow-copy">
      <h2 id="climb-title" className="display">Which agent fits your task?</h2>
      <p>Give each agent its own copy of the same project. Compare the results and the cost of each prompt.</p>
      <a className="mk-btn mk-primary" href="/examples/?example=evals/compare-harnesses#quickstart-title" data-track="use-case-benchmark">Run a benchmark</a>
    </div>
    <div className="ow-result" data-plug="compare" data-theme="website">
      <Select value={task} onValueChange={setTask}>
        <SelectTrigger size="lg" aria-label="Benchmark task"><SelectValue>{name(active)}</SelectValue></SelectTrigger>
        <SelectContent data-theme="website">
          {tasks.map(t => <SelectItem key={id(t)} value={id(t)}>{name(t)}</SelectItem>)}
        </SelectContent>
      </Select>
      <blockquote>{prompt(active)}</blockquote>
      {multi && <Rounds series={entries.map(({agent,points}, i) => ({
        name: name(agent), marker: 'circle', color: palette[i % palette.length],
        label: n => 'Round ' + n, points: points.map(r => [r.round, r.score]),
      }))} />}
      <div className="ow-outcomes" aria-live="polite">
        {entries.map(({agent,logo,last},i) => <div key={id(agent)}>
          <strong style={multi ? {color: palette[i % palette.length]} : undefined}>
            {logo && <img src={logo} width="26" height="26" alt="" />}{name(agent)}
          </strong>
          <b>{verdict(task, last.score)}</b>
          {last.cost_usd != null && <span>{price.format(last.cost_usd)} per prompt</span>}
          {last.sandbox && <small>{last.sandbox}</small>}
        </div>)}
      </div>
    </div>
  </article>;
}

export default function Climb({harnesses}: {harnesses: Harness[]}) {
  return <section id="benchmark" className="ow-climb wrap" aria-labelledby="climb-title" data-cta-placement="benchmark">
    {tasks.length > 0 && <Compare harnesses={harnesses} />}
    <article className="ow-product ow-hill" id="hill" data-bay data-device="climb">
      <div className="ow-copy">
        <h3>Keep the best attempt.</h3>
        <p>Leave an agent in its sandbox with a goal and a way to score its work. Each round starts from the best version so far.</p>
        <a className="mk-btn mk-primary" href="/?agent=opencode#terminal">
          <img src="/images/harness/opencode.svg" width="22" height="22" alt="" /> Watch OpenCode
        </a>
      </div>
      <figure className="ow-chart" data-plug="climb" data-theme="website" aria-label="OpenCode toast score by round">
        <figcaption className="ow-legend">
          <strong><img width="22" height="22" src="/images/harness/opencode.svg" alt="" />OpenCode</strong>
          <span>{story.opencode.sandboxId}</span>
        </figcaption>
        <blockquote>{story.opencode.prompt}</blockquote>
        <Rounds toast series={[{
          name: 'OpenCode', marker: 'circle', color: palette[0], label: n => 'Round ' + n, points: toastScores,
        }]} />
      </figure>
    </article>
  </section>;
}
