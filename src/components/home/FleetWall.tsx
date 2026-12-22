import { useEffect, useRef, useState, type PointerEvent } from 'react';
import type { Lamp } from '../../data/fleet-wall';

type Props = { lamps: Lamp[]; top: number[]; unit: string; cost: string };
const STEP_MS = 1700, HOLD_MS = 4200;
const PROMPT = 'Six servers, unknown capacity. Find the traffic split that serves the most requests before one falls over.';

/** Each lamp switches at its own moment, so a round spreads over the wall like lights coming on. */
const delay = (i: number) => (i * 7919) % 1100;

// The server draws the finished wall; the rounds play by themselves while the wall is on screen, and start again.
export default function FleetWall({ lamps, top, unit, cost }: Props) {
  const last = top.length - 1;
  const [round, setRound] = useState(last);
  const [over, setOver] = useState<number | null>(null);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    let timer = 0, seen = false, at = -1;
    const stop = () => { clearTimeout(timer); timer = 0; };
    const next = () => {
      at = at >= last ? -1 : at + 1;
      setRound(at);
      timer = window.setTimeout(next, at === last ? HOLD_MS : at < 0 ? 900 : STEP_MS);
    };
    const read = () => {
      stop();
      if (still.matches) { at = last; setRound(last); } else if (seen && !document.hidden) next();
    };
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting !== seen) { seen = entry.isIntersecting; read(); } }, { rootMargin: '-15% 0px' });
    observer.observe(root.current!);
    document.addEventListener('visibilitychange', read);
    still.addEventListener('change', read);
    return () => { stop(); observer.disconnect(); document.removeEventListener('visibilitychange', read); still.removeEventListener('change', read); };
  }, [last]);

  const best = top[last];
  const point = (event: PointerEvent) => {
    const i = (event.target as HTMLElement).dataset.lamp;
    setOver(i === undefined ? null : Number(i));
  };
  const picked = over === null ? null : lamps[over];
  const score = (lamp: Lamp) => (round < 0 ? 0 : lamp.best[round]);

  return (
    <div className="fw" ref={root}>
      <div className="fw-task">
        <p>{PROMPT}</p>
      </div>
      <svg className="fw-cables" viewBox="0 0 1200 96" preserveAspectRatio="none" aria-hidden="true">
        {[60, 276, 492, 708, 924, 1140].map((x, i) => {
          const d = `M600 0 C600 58 ${x} 34 ${x} 96`;
          return <g key={x}><path d={d} /><path className="fw-pulse" d={d} pathLength={100} style={{ animationDelay: `${i * -0.37}s` }} /></g>;
        })}
      </svg>
      <div className="fw-wall" role="img" onPointerMove={point} onPointerLeave={() => setOver(null)}
        aria-label={`${lamps.length} sandboxes. The best answer went from ${top[0]} to ${best} ${unit}.`}>
        {lamps.map((lamp, i) => {
          const s = score(lamp) / best;
          return <i key={lamp.sandbox + i} data-lamp={i} data-on={s > .8 || undefined}
            style={{ '--glow': (s * s).toFixed(3), transitionDelay: `${delay(i)}ms` } as React.CSSProperties} />;
        })}
      </div>
      <dl className="fw-read">
        <div>
          <dt>{picked ? 'Its best answer' : 'Best answer'}</dt>
          <dd>{picked ? score(picked) : round < 0 ? 0 : top[round]} <small>{unit}</small></dd>
        </div>
        <div>
          <dt>{picked ? 'Sandbox' : `Compute for the whole wall`}</dt>
          <dd className={picked ? 'fw-id' : undefined}>{picked ? picked.sandbox.replace('sandbox-', '') : cost}</dd>
        </div>
        <a className="btn" href="/benchmarks/" data-cta="fleet-benchmarks" data-track="fleet-benchmarks">See the run <span aria-hidden="true">→</span></a>
      </dl>
    </div>
  );
}
