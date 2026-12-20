import { useEffect, useMemo, useState } from 'react';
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
  const improved = workers.filter(({ scores }) => {
    const first = scores[0];
    return first != null && scores.some(value => value != null && value > first);
  }).length;
  const paired = workers.filter(w => w.scores[0] != null && w.scores[rounds - 1] != null);
  const higher = paired.filter(w => w.scores[rounds - 1]! > w.scores[0]!).length;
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
  return { cost, costs, improved, comparable, higher, paired: paired.length, scores, series };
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

export default function HillClimb({ data }: { data: Study }) {
  const [taskId, setTask] = useState('traffic');
  const [agentId, setAgent] = useState('all');
  const [round, setRound] = useState(data.rounds - 1);
  const task = data.tasks.find(t => t.id === taskId)!;
  const agent = data.agents.find(a => a.id === agentId);
  const workers = useMemo(() => task.workers.filter(w => !agent || w.agent === agent.id), [agent, task]);
  const stats = useMemo(() => results(workers, data.rounds), [workers, data.rounds]);
  const n = stats.comparable.length;
  const hist = stats.scores[round];
  const [mode, setMode] = useState('score');
  const [playing, play] = useState(false);
  const cost = mode === 'cost';
  const score = (value: number) => task.id === 'bakery' ? '$' + print(value) + ' per day'
    : task.id === 'audio' ? print(value) + '% of perfect sync' : print(value) + ' ' + task.unit;
  const Icon = icons[task.id];
  const series = stats.series.map(item => ({ ...item, highlight: (x: number) => x === round + 1 }));
  useEffect(() => {
    if (!playing) return;
    if (round === data.rounds - 1) { play(false); return; }
    const timer = window.setTimeout(() => setRound(round + 1), 1250);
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
          {agent ? <span className="sp-agent"><img src={agent.logo} alt="" />{agent.name}</span> : 'All harnesses'}
        </SelectTrigger>
        <SelectContent className="light">
          <SelectItem value="all">All harnesses</SelectItem>
          {data.agents.map(h => <SelectItem value={h.id} key={h.id} textValue={h.name}>
            <span className="inline-flex items-center gap-2"><img width="19" height="19" src={h.logo} alt="" />{h.name}</span>
          </SelectItem>)}
        </SelectContent>
      </Select>
      <span className="peak">Peak for this task · <strong>{task.peak} sandboxes at once</strong></span>
    </div>
    <h3 className="objective" aria-live="polite">{task.score}</h3>
    <div className="study-readings">
      <div><b>{stats.improved} of {workers.length}</b> sandboxes beat round 1</div>
      <div><b>{stats.higher} of {stats.paired}</b> finished above round 1</div>
      <div><b>{workers.length - stats.paired}</b> missing a first or last score</div>
      <div><b>{usd(stats.cost)}</b> sandbox compute</div>
    </div>
    <div className="figures">
      <figure>
        <figcaption>Best score so far</figcaption>
        <div className="rounds" role="group" aria-label="Score by round">
          <Button variant="ghost" aria-label={playing ? 'Pause rounds' : 'Play rounds'}
            title={playing ? 'Pause' : 'Play rounds'} onClick={() => {
              if (!playing) { setMode('score'); setRound(0); }
              play(!playing);
            }}>{playing ? <Pause /> : <Play />}</Button>
          Round {stats.scores.map((_, i) => <Button key={i} variant="bare" aria-pressed={round === i}
            aria-label={'Round ' + (i + 1)} onClick={() => { play(false); setRound(i); }}>{i + 1}</Button>)}
        </div>
        {n > 0 ? <Lines series={series} format={print} rows={11} axis={v => Number.isInteger(v) ? String(v) : ''} />
          : <p className="empty-grades">No sandbox scored in the first round and a later round.</p>}
        <div className="axis">Round {round + 1} median · <b>{n > 0 ? score(median(hist)) : '—'}</b></div>
      </figure>
      <figure>
        <figcaption>{task.name} · {cost ? 'compute cost' : 'best score'}</figcaption>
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
          unit={cost ? 'per sandbox' : task.unit} rows={11} color={cost ? '#b56709' : '#644ac9'} format={cost ? usd : print} />
          : <p className="empty-grades">Choose a different harness to see its scores.</p>}
        <div className="axis">{cost ? 'Compute for all rounds · USD' : task.unit}</div>
      </figure>
    </div>
    <div className="study-facts">
      <p>Scores follow {n} sandboxes with a grade in round 1 and at least one later round.
        Each keeps its best grade so far. The cost chart includes all {workers.length} sandboxes.</p>
      <p>Shared logins, different models and uneven samples rule out ranking harnesses.
        The {confidence.percent}% Wilson interval for improvement is {interval(stats.improved, workers.length)} if runs are independent.</p>
    </div>
    <div className="study-code">
      <span>{agent ? agent.model + ' · ' + agent.billing : data.count + ' sandboxes across all tasks · ' + usd(data.cost)} · Excludes subscriptions</span>
      <a href={code + 'scripts/harness-benchmark/climb/live.py#L275-L281'}>Python loop <ArrowUpRight /></a>
      <a href={code + 'scripts/harness-benchmark/climb/controller.mts#L193-L204'}>TypeScript loop <ArrowUpRight /></a>
    </div>
  </div>;
}
