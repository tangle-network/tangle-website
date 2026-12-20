import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Histogram, Lines } from '@tangle-network/charts/react';
import '@tangle-network/charts/react/live.css';
import { Button } from '@tangle-network/ui/primitives';
import type { Task, Worker } from './climb';

export const formatClimbScore = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format;
type Point = [number, number];
type Group = { workers: Worker[]; free: Set<string>; rounds: number };

function distribution({ workers, free, rounds }: Group) {
  const planScores: Point[] = [];
  const freeScores: Point[] = [];
  const means: Point[][] = [];
  const samples = Array.from({ length: rounds }, (_, i) => {
    const round = i + 1;
    const values: number[] = [];
    for (const worker of workers) {
      const value = worker.scores[i];
      if (value == null) continue;
      values.push(value);
      (free.has(worker.agent) ? freeScores : planScores).push([round, value]);
    }
    if (!values.length) return { round, count: 0, average: '—', range: '—' };
    const mean = values.reduce((sum, n) => sum + n, 0) / values.length;
    // No interpolation across a round without a single submission.
    const last = means.at(-1);
    if (last && last.at(-1)![0] === round - 1) last.push([round, mean]);
    else means.push([[round, mean]]);
    const low = Math.min(...values);
    const high = Math.max(...values);
    return { round, count: values.length, average: formatClimbScore(mean),
      range: low === high ? formatClimbScore(low) : formatClimbScore(low) + '–' + formatClimbScore(high) };
  });
  return { planScores, freeScores, means, samples };
}

// Hold the grid steady across filters. Use a round tick above the simulator's
// upper bound, independent of which runs produced a score.
function scale(maximum: number) {
  const magnitude = 10 ** Math.floor(Math.log10(maximum / 4));
  const step = Math.ceil(maximum / (2 * magnitude)) * magnitude / 2;
  return Array.from({ length: 5 }, (_, i) => ({ value: i * step, label: formatClimbScore(i * step) }));
}

const Chart = memo(function Chart({ data, maximum }: {
  data: ReturnType<typeof distribution>; maximum: number;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const [visible, show] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => show(entry.isIntersecting), { rootMargin: '96px' });
    observer.observe(frame.current!);
    return () => observer.disconnect();
  }, []);
  const ticks = scale(maximum);
  const yMax = ticks.at(-1)!.value;
  const coordinate = ([round, value]: Point) => {
    const x = (round - 1) * 100 / Math.max(1, data.samples.length - 1);
    return x.toFixed(2) + ' ' + (100 - 100 * value / yMax).toFixed(2);
  };
  const dots = [
    { name: 'Plan model', color: 'var(--iris-9)', dots: true, points: data.planScores },
    { name: 'Free model', color: 'var(--orange-10)', dots: true, points: data.freeScores },
  ].filter(s => s.points.length > 0);
  const averages = data.means.map((points, i) => ({
    name: 'Average ' + i, color: 'var(--type)', marker: 'circle' as const, points,
  }));
  return <div className="climb-marks" ref={frame} aria-hidden="true">
    {visible && <Lines series={[...dots, ...averages]} rows={10} ticks={ticks} axis={() => ''} />}
    <noscript>
      <div className="climb-static">
        <div className="climb-static-axis">{ticks.toReversed().map(t => <span key={t.value}>{t.label}</span>)}</div>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          {dots.map(series => <path key={series.name} fill="none" stroke={series.color} strokeWidth="3"
            strokeLinecap="round" vectorEffect="non-scaling-stroke"
            d={series.points.map(point => 'M' + coordinate(point) + 'h.01').join('')} />)}
          {averages.map(series => <path key={series.name} fill="none" stroke={series.color} strokeWidth="2"
            vectorEffect="non-scaling-stroke" d={'M' + series.points.map(coordinate).join('L')} />)}
        </svg>
      </div>
    </noscript>
  </div>;
});

interface PlotProps extends Group {
  task: Task;
  selected: number;
  onSelect: (round: number) => void;
}

export default function ScorePlot({ task, workers, free, rounds, selected, onSelect }: PlotProps) {
  const data = useMemo(() => distribution({ workers, free, rounds }), [workers, free, rounds]);
  const sample = data.samples[selected - 1];
  const bins = useMemo(() => {
    // Include the exact maximum in the final interval, never in an extra bin.
    const bins = 9;
    const step = Math.ceil(task.maximum / bins);
    const counts = Array.from({ length: bins }, (_, i) => ({ lo: i * step, hi: (i + 1) * step, n: 0 }));
    for (const worker of workers) {
      const value = worker.scores[selected - 1];
      if (value != null) counts[Math.min(counts.length - 1, Math.floor(value / step))].n++;
    }
    return counts;
  }, [workers, selected, task.maximum]);
  const describe = (s: typeof sample) => 'Round ' + s.round + (s.count
    ? ', average ' + s.average + ' ' + task.unit + ', range ' + s.range + ', ' + s.count + ' scores'
    : ', no scores');
  return <figure className="climb-figure" aria-label={task.title}>
    <div className="climb-graph">
      <Chart data={data} maximum={task.maximum} />
      <span className="climb-axis">Round</span>
      <div className="climb-rounds" role="group" aria-label={task.label + ' scores by round'}>
        {data.samples.map((s, i) =>
          <Button type="button" variant="bare" key={i} tabIndex={s.round === selected ? 0 : -1}
            aria-label={describe(s)} aria-pressed={s.round === selected}
            onPointerEnter={event => { if (event.pointerType === 'mouse') onSelect(s.round); }}
            onClick={() => onSelect(s.round)} onFocus={() => onSelect(s.round)}
            onKeyDown={event => {
              const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: rounds - 1 }[event.key];
              if (next === undefined) return;
              event.preventDefault();
              const controls = event.currentTarget.parentElement!.querySelectorAll('button');
              controls[(next + rounds) % rounds].focus({ preventScroll: true });
            }}>
            <span>{s.round}</span>
          </Button>
        )}
      </div>
    </div>
    <dl className="climb-readout">
      <div><dt>Average</dt><dd>{sample.average}</dd></div>
      <div><dt>Range</dt><dd>{sample.range}</dd></div>
      <div><dt>Scored</dt><dd>{sample.count}/{workers.length}</dd></div>
    </dl>
    <div className="score-bins" aria-label={'Distribution of ' + task.label + ' scores in round ' + selected}>
      <div className="climb-unit">Sandboxes by score · Round {selected}</div>
      {sample.count ? <Histogram bins={bins} unit={task.unit} rows={8} color="var(--iris-9)" /> :
        <span>No scores in this round</span>}
    </div>
  </figure>;
}
