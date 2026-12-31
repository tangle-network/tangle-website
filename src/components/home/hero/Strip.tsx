import { useEffect, useRef, type CSSProperties, type PointerEvent } from 'react';
import { V, type Clock, type Run } from './run';

const W = 1000, H = 100, x = (v: number) => (v - 1) / (V - 1);
interface Props { run: Run; best: number[]; cross: number; v: number; clock: Clock; go(v: number): void; peek: number | null; onPeek(v: number | null): void }

/** The one time control. The line is the best result so far against the target; under it, each tool sits at the version that added it. */
export default function Strip({ run, best, cross, v, clock, go, peek, onPeek }: Props) {
  const root = useRef<HTMLDivElement>(null), input = useRef<HTMLInputElement>(null), grip = useRef<{ x: number; y: number; on: boolean } | null>(null);
  const y = (score: number) => { const [a, b] = run.range; return 6 + (H - 12) * (1 - Math.max(0, Math.min(1, (score - a) / (b - a)))); };
  const path = (from: number, to: number) => { let d = `M${x(from) * W} ${y(run.steps[best[from === cross ? from - 1 : from]].score)}`; for (let k = from; k <= to; k++) d += `H${x(k) * W}V${y(run.steps[best[k]].score)}`; return d; };
  useEffect(() => { const put = (t: number) => root.current?.style.setProperty('--x', String(x(t))); put(clock.t); clock.on.add(put); return () => { clock.on.delete(put); }; }, [clock]);

  // The slider itself is for keys and screen readers. A finger has to move sideways first, so a swipe up the page never changes the version.
  const to = (e: PointerEvent) => { const b = e.currentTarget.getBoundingClientRect(), n = Math.max(1, Math.min(V, 1 + Math.round((e.clientX - b.left - 12) / (b.width - 24) * (V - 1)))); if (n !== v) go(n); };
  const down = (e: PointerEvent) => { if (e.button) return; grip.current = { x: e.clientX, y: e.clientY, on: e.pointerType === 'mouse' }; e.currentTarget.setPointerCapture(e.pointerId); if (grip.current.on) { e.preventDefault(); input.current?.focus({ preventScroll: true }); to(e); } };
  const drag = (e: PointerEvent) => { const g = grip.current; if (!g) return; const dx = Math.abs(e.clientX - g.x); if (dx > 8 && dx > Math.abs(e.clientY - g.y)) g.on = true; if (g.on) to(e); };
  const up = (e: PointerEvent) => { if (grip.current) to(e); grip.current = null; };

  const now = run.steps[v], done = v >= cross, latest = run.steps.reduce((a, s, k) => (s.tool && k <= v ? k : a), 1);
  return (
    <div className="hero-strip" ref={root} data-done={done || undefined} data-low={run.low || undefined} data-top={y(run.target.at) < 25 || undefined} style={{ '--x': x(v), '--y': `${y(run.steps[best[v]].score)}%`, '--target': `${y(run.target.at)}%` } as CSSProperties}>
      <div className="hero-chart">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true"><path d={path(1, V)} /></svg>
        <svg className="hero-past" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true"><path d={path(1, cross - 1) + `H${x(cross) * W}`} /><path className="hero-gold" d={path(cross, V)} /></svg>
        {run.steps.map((s, k) => s.undone && <i key={k} className="hero-undone" data-on={k <= v || undefined} style={{ left: `${x(k) * 100}%`, top: `${y(s.score)}%` }} />)}
        <p className="hero-target"><span>{done ? run.target.beaten : run.target.label}</span></p>
        <input ref={input} type="range" min={1} max={V} step={1} value={v} aria-label="Version of the fleet’s tools" aria-valuetext={`Version ${v}. ${now.text}${now.undone ? ' Worse. Undone.' : ''} ${run.facts(v).map((f) => `${f.name}: ${f.value}${f.unit ? ` ${f.unit}` : ''}`).join('. ')}.`} onKeyDown={(e) => { if (/^(Arrow|Home|End|Page)/.test(e.key)) go(v); /* a key that moves nothing still stops the climb */ }} onChange={(e) => go(+e.currentTarget.value)} />
        <i className="hero-hand" />
        <div className="hero-pull" onPointerDown={down} onPointerMove={drag} onPointerUp={up} onPointerCancel={() => { grip.current = null; }} />
      </div>
      <ol className="hero-tools" aria-label="Tools the fleet built for itself">{run.steps.map((s, k) => s.tool && <li key={k} data-on={k <= v || undefined} data-new={k === latest || undefined} data-peek={k === peek || undefined} data-end={k > 34 || undefined} style={{ '--at': x(k) } as CSSProperties}
        onPointerEnter={(e) => { if (e.pointerType === 'mouse') onPeek(k); }} onPointerLeave={() => onPeek(null)} onClick={() => go(k)}>{s.tool}</li>)}</ol>
    </div>
  );
}
