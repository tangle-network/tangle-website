import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Lines } from '@tangle-network/charts/react';
import type { Task, Track } from '../../data/scoreboard';
import '@tangle-network/charts/react/live.css';

export const traceColor = (i: number) => i === 0 ? 'var(--btn-primary-bg)' :
  'color-mix(in srgb, var(--chart-category-2, var(--amber-11)) 80%, var(--ink))';

type Dot = { x: number; y: number; index: number };
type Props = {
  metric: Task['metric'];
  tracks: Track[];
  rounds: number[];
  step: number;
  choose: (index: number) => void;
  format: (score: number) => string;
  label: (round: number) => string;
};

// Read the shared chart's projected points. The cursor and the keyboard control
// can only visit measured rounds, even if the histories skip different rounds.
export default function Trace({ metric, tracks, step, rounds, choose, format, label }: Props) {
  const graph = useRef<HTMLDivElement>(null);
  const pinned = useRef(false);
  const [positions, setPositions] = useState<Map<number, Dot[]>>(new Map());
  const parser = metric === 'Speedup';
  const ticks = metric === 'Toast score' ? [0, 25, 50, 75, 100] : parser ? [0, 2, 4, 6] : undefined;
  const round = rounds[step];

  useEffect(() => {
    const root = graph.current!;
    const read = () => {
      const next = new Map<number, Dot[]>();
      root.querySelectorAll<SVGPolylineElement>('polyline[data-series]').forEach((curve, index) => {
        tracks[index]?.points.forEach(([at], i) => {
          const { x, y } = curve.points.getItem(i);
          next.set(at, [...(next.get(at) ?? []), { x, y, index }]);
        });
      });
      setPositions(next);
    };
    const changes = new MutationObserver(read);
    changes.observe(root.querySelector('.ov-plot')!, { subtree: true, childList: true, attributes: true, attributeFilter: ['points'] });
    read();
    return () => changes.disconnect();
  }, [tracks]);

  const point = (event: PointerEvent) => {
    // After clicking a round, the visitor can reach Copy link without the
    // cursor following their mouse across another point on the way out.
    if ((pinned.current || event.pointerType === 'touch') && !event.buttons) return;
    const x = event.clientX - graph.current!.getBoundingClientRect().left;
    let closest = Infinity;
    let nearest = step;
    rounds.forEach((at, i) => {
      const dot = positions.get(at)?.[0];
      if (dot && Math.abs(x - dot.x) < closest) {
        closest = Math.abs(x - dot.x);
        nearest = i;
      }
    });
    if (nearest !== step) choose(nearest);
  };
  const dots = positions.get(round);
  const scores = tracks.flatMap(track => {
    const point = track.points.find(([at]) => at === round);
    return point ? [track.name + ' ' + format(point[1])] : [];
  });
  return <div className="plot-window" ref={graph} role="slider" aria-label={metric}
    aria-valuemin={rounds[0]} aria-valuemax={rounds.at(-1)} aria-valuenow={round}
    aria-valuetext={[label(round), ...scores].join(', ')} tabIndex={0}
    onPointerEnter={() => { pinned.current = false; }}
    onPointerDown={event => { pinned.current = true; point(event); }}
    onPointerMove={point} onPointerLeave={() => { pinned.current = false; }} onKeyDown={event => {
      const next = { ArrowLeft: step - 1, ArrowRight: step + 1, ArrowUp: step + 1,
        ArrowDown: step - 1, Home: 0, End: rounds.length - 1 }[event.key];
      if (next == null) return;
      event.preventDefault();
      pinned.current = true;
      choose(Math.max(0, Math.min(next, rounds.length - 1)));
    }}>
    <Lines series={tracks.map((track, i) => ({
      name: track.name, points: track.points, marker: i === 0 ? 'circle' : 'diamond',
      color: traceColor(i), label: (at: number) => track.name + ' · ' + label(at),
    }))} format={format} rows={14} axis={n => Number.isInteger(n) ? label(n) : ''}
      ticks={ticks?.map(value => ({ value, label: parser ? value + '×' : String(value) }))} />
    {dots && <div className="probe" aria-hidden="true" style={{ transform: 'translateX(' + dots[0].x + 'px)' }}>
      {dots.map(({ y, index }) => <span key={index} style={{ top: y, color: traceColor(index) }} />)}
    </div>}
  </div>;
}
