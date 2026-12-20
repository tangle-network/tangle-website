import { memo, useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, AudioLines, Croissant, Network, Pause, Play } from 'lucide-react';
import { Lines, Histogram } from '@tangle-network/charts/react';
import { Button, Select, SelectContent, SelectItem, SelectTrigger } from '@tangle-network/ui/primitives';
import '@tangle-network/charts/react/live.css';
import type { Study, Trial } from '../../data/climb-study';
import { confidence } from '../../data/interval';

const icons = { audio: AudioLines, bakery: Croissant, traffic: Network };
const code = 'https://github.com/tangle-network/tangle-website/blob/1ec9bb9b8be21d1eb5800b07a42c5ebc048c0d58/';
const digits = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const print = digits.format;
const usd = (cost: number) => '$' + cost.toFixed(cost < .1 ? 4 : 2);

function median(values: number[]) {
  const items = [...values].sort((a, b) => a - b);
  return (items[Math.floor((items.length - 1) / 2)] + items[Math.floor(items.length / 2)]) / 2;
}

// Wilson score limits for the fraction of assigned sandboxes that ever
// beat their first grade. This is descriptive, conditional on independence.
function interval(success: number, n: number) {
  const { z } = confidence;
  const p = success / n;
  const center = p + z * z / (2 * n);
  const radius = z * Math.sqrt((p * (1 - p) + z * z / (4 * n)) / n);
  const percent = (m: number) => Math.round(100 * m / (1 + z * z / n)) + '%';
  return percent(center - radius) + '–' + percent(center + radius);
}

function results(workers: Trial[], rounds: number) {
  // Hold the comparison group fixed. Only observed scores can set a new best.
  const comparable = workers.filter(({ scores }) => scores[0] != null && scores.slice(1).some(value => value != null));
  const cost = workers.reduce((sum, worker) => sum + worker.cost, 0);
  const scores = Array.from({ length: rounds }, (_, i) => comparable.map(w =>
    Math.max(...w.scores.slice(0, i + 1).filter((score): score is number => score != null))));
  const costs = workers.map(w => w.cost);
  const series = [
    { name: 'Median', color: '#6245ce', marker: 'circle' as const,
      points: scores.map((values, i) => [i + 1, median(values)] as [number, number]) },
    { name: 'Highest', color: '#ab5400', marker: 'diamond' as const, dash: 'dash' as const,
      points: scores.map((values, i) => [i + 1, Math.max(...values)] as [number, number]) },
  ];
  if (series[0].points.every(([, y], i) => y === series[1].points[i][1])) series.pop();
  return { cost, costs, comparable, scores, series };
}

function bins(scores: number[], all: number[]) {
  // One bin width for every round of this task. The rightmost bin includes the maximum.
  const low = Math.min(0, ...all);
  const raw = (Math.max(...all) - low) / 12;
  const step = raw > 0 ? 10 ** Math.floor(Math.log10(raw)) : 1;
  const width = Math.ceil(raw / step) * step || step;
  const bins = Array.from({ length: 12 }, (_, i) => ({ lo: low + i * width, hi: low + (i + 1) * width, n: 0 }));
  for (const value of scores) bins[Math.min(bins.length - 1, Math.floor((value - low) / width))].n++;
  return bins;
}

// Each mark is one real sandbox in a stable order. Keep missing scores
// separate from ties. The whole strip is one keyboard stop.
function compared(trial: Trial, round: number) {
  const start = trial.scores[0];
  const current = trial.scores[round];
  const values = trial.scores.slice(0, round + 1).filter((n): n is number => n != null);
  const best = values.length ? Math.max(...values) : null;
  return {
    ...trial, start, current, best, comparable: start != null && current != null,
    improved: start != null && best != null && best > start,
    higher: start != null && current != null && current > start,
  };
}

const RunStrip = memo(function RunStrip({ runs, agents, unit }: {
  runs: ReturnType<typeof compared>[]; agents: Study['agents']; unit: string;
}) {
  const [selected, select] = useState<number>();
  const pick = runs[selected ?? 0];
  const summary = pick && [
    agents.find(a => a.id === pick.agent)?.name, pick.sandbox,
    'First ' + (pick.start == null ? '—' : print(pick.start)),
    'Best ' + (pick.best == null ? '—' : print(pick.best) + ' ' + unit), usd(pick.cost),
  ].join(' · ');
  if (!runs.length) return null;
  return <div className="trial-strip">
    <div className="trial-rack" onPointerLeave={() => select(undefined)}
      onPointerMove={event => {
        if (event.pointerType !== 'mouse') return;
        const rect = event.currentTarget.getBoundingClientRect();
        select(Math.max(0, Math.min(runs.length - 1, Math.floor((event.clientX - rect.left) * runs.length / rect.width))));
      }}>
      {runs.map((trial, i) => <i key={trial.sandbox} aria-hidden="true" data-picked={selected === i || undefined}
        data-mark={trial.improved ? 'higher' : trial.comparable ? 'level' : 'missing'} />)}
      <input aria-label="Inspect a sandbox" aria-valuetext={summary} type="range" min={0} max={runs.length - 1}
        value={selected ?? 0} onChange={e => select(Number(e.target.value))}
        onFocus={() => select(i => i ?? 0)} onBlur={() => select(undefined)} />
    </div>
    <div className="trial-caption">
      {selected == null
        ? <><span data-mark="higher">Beat round 1</span><span data-mark="level">No gain yet</span>
          <span data-mark="missing">Missing score</span></>
        : <span>{summary}</span>}
    </div>
  </div>;
});

export default function HillClimb({ data }: { data: Study }) {
  const [taskId, setTask] = useState('traffic');
  const [agentId, setAgent] = useState('all');
  const [round, setRound] = useState(data.rounds - 1);
  const task = data.tasks.find(t => t.id === taskId)!;
  const agent = data.agents.find(a => a.id === agentId);
  const workers = useMemo(() => task.workers.filter(w => !agent || w.agent === agent.id), [agent, task]);
  const stats = useMemo(() => results(workers, data.rounds), [workers, data.rounds]);
  const runs = useMemo(() => workers.map(w => compared(w, round)), [workers, round]);
  const improved = runs.filter(run => run.improved).length;
  const paired = runs.filter(run => run.comparable).length;
  const higher = runs.filter(run => run.higher).length;
  const n = stats.comparable.length;
  const hist = stats.scores[round];
  const [mode, setMode] = useState('score');
  const [playing, play] = useState(false);
  const cost = mode === 'cost';
  const score = (value: number) => task.id === 'bakery' ? '$' + print(value) + ' per day'
    : task.id === 'audio' ? print(value) + '% of perfect sync' : print(value) + ' ' + task.unit;
  const Icon = icons[task.id];
  const ticks = stats.scores.map((_, i) => ({ value: i + 1, label: String(i + 1) }));
  const series = stats.series.map(item => ({
    ...item, dots: true, label: (x: number) => 'Round ' + x,
    highlight: (x: number) => x === round + 1,
  }));
  useEffect(() => {
    if (!playing) return;
    if (round === data.rounds - 1) { play(false); return; }
    const timer = window.setTimeout(() => setRound(round + 1), 950);
    return () => window.clearTimeout(timer);
  }, [round, playing, data.rounds]);
  return <div className="experiment light" data-theme="light" id="study">
    <div className="study-pickers">
      <Select value={taskId} onValueChange={setTask}>
        <SelectTrigger size="lg" aria-label="Simulation">
          <span className="sp-agent"><Icon />{task.name}</span>
        </SelectTrigger>
        <SelectContent className="light">
          {data.tasks.map(t => {
            const Icon = icons[t.id];
            return <SelectItem value={t.id} key={t.id} textValue={t.name}><span className="inline-flex items-center gap-2"><Icon size={18} />{t.name}</span></SelectItem>;
          })}
        </SelectContent>
      </Select>
      <Select value={agentId} onValueChange={setAgent}>
        <SelectTrigger size="lg" aria-label="Benchmark harness">
          {agent ? <span className="sp-agent"><img src={agent.logo} alt="" />{agent.name}</span> : 'All coding tools'}
        </SelectTrigger>
        <SelectContent className="light">
          <SelectItem value="all">All coding tools</SelectItem>
          {data.agents.map(h => <SelectItem value={h.id} key={h.id} textValue={h.name}>
            <span className="inline-flex items-center gap-2"><img width="19" height="19" src={h.logo} alt="" />{h.name}</span>
          </SelectItem>)}
        </SelectContent>
      </Select>
      <span className="peak">Peak for this task · <strong>{task.peak} sandboxes at once</strong></span>
    </div>
    <h3 className="objective" aria-live="polite">{task.score}</h3>
    <div className="study-readings">
      <div><b>{improved} of {workers.length}</b> beat round 1 so far</div>
      <div><b>{higher} of {paired}</b> higher in round {round + 1}</div>
      <div><b>{workers.length - paired}</b> missing a score to compare</div>
      <div><b>{usd(stats.cost)}</b> compute for all rounds</div>
    </div>
    <RunStrip key={task.id + agentId} runs={runs} agents={data.agents} unit={task.unit} />
    <div className="figures">
      <figure>
        <figcaption>Best scores by round</figcaption>
        <div className="rounds" role="group" aria-label="Score by round">
          <Button variant="ghost" aria-label={playing ? 'Pause rounds' : 'Play rounds'}
            title={playing ? 'Pause' : 'Play rounds'} onClick={() => {
              if (!playing) { setMode('score'); setRound(0); }
              play(!playing);
            }}>{playing ? <Pause /> : <Play />}</Button>
          Round {stats.scores.map((_, i) => <Button key={i} variant="bare" aria-pressed={round === i}
            aria-label={'Round ' + (i + 1)} onClick={() => { play(false); setRound(i); }}>{i + 1}</Button>)}
        </div>
        {n > 0 ? <Lines series={series} format={print} rows={10} ticks={ticks} axis={v => 'Round ' + v} />
          : <p className="empty-grades">No sandbox scored in the first round and a later round.</p>}
        <div className="axis">Round {round + 1} median · <b>{n > 0 ? score(median(hist)) : '—'}</b></div>
      </figure>
      <figure>
        <figcaption>{task.name} · sandboxes by {cost ? 'cost' : 'score'}</figcaption>
        <div className="chart-options">
          <Select value={mode} onValueChange={m => { play(false); setMode(m); }}>
            <SelectTrigger size="md" aria-label="Histogram measure">
              {cost ? 'Cost per sandbox' : 'Best through round ' + (round + 1)}
            </SelectTrigger>
            <SelectContent className="light">
              <SelectItem value="score">Best score</SelectItem>
              <SelectItem value="cost">Cost per sandbox</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {cost || n > 0 ? <Histogram bins={cost ? bins(stats.costs, stats.costs) : bins(hist, stats.scores.flat())}
          unit={cost ? 'per sandbox' : task.unit} rows={10} color={cost ? '#b56709' : '#644ac9'} format={cost ? usd : print} />
          : <p className="empty-grades">Choose a different harness to see its scores.</p>}
        <div className="axis">{cost ? 'Compute for all rounds · USD' : task.unit}</div>
      </figure>
    </div>
    <div className="study-facts">
      <p>Scores track the best result for each of {n} sandboxes graded in round 1 and a later round.
        Costs include all {workers.length}, even those without a score.</p>
      <p>{round > 0
        ? <>If runs are independent, the {confidence.percent}% confidence interval for improvement is {interval(improved, workers.length)}. </>
        : <>Round 1 sets the starting score for each sandbox. </>}
        Shared logins, different models and uneven samples prevent a fair ranking.</p>
    </div>
    <div className="study-code">
      <span>{agent ? agent.model + ' · ' + agent.billing : data.count + ' sandboxes across all tasks · ' + usd(data.cost)} · Excludes subscriptions</span>
      <a href={code + 'scripts/harness-benchmark/climb/live.py#L275-L281'}>Python loop <ArrowUpRight /></a>
      <a href={code + 'scripts/harness-benchmark/climb/controller.mts#L193-L204'}>TypeScript loop <ArrowUpRight /></a>
    </div>
  </div>;
}
