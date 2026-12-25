/* The engine scene, and the only file the hero knows about it. To put in another engine, export its run and View from a new file and
   name that file in Hero.tsx: the clock, the time strip, the numbers and the reading line stay as they are. */
import { memo, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as Point } from 'react';
import { calm, clamp, ease, sharpness, wrap } from '../kit';
import { onward, usePoint } from '../point';
import type { Look, ViewProps } from '../run';
import { EACH, STAGES, WON, bestAt, designs, stageOf, engineRun } from './story';
import { ANGLES, ROUND, Viewer, file } from './viewer';

const END = STAGES - 1, NARROW = 860;

function View({ v, peek, clock, show, look, active, done, hold }: ViewProps) {
  const canvas = useRef<HTMLCanvasElement>(null), wall = useRef<HTMLDivElement>(null), grip = useRef({ x: 0, t: 0 }), aimed = useRef<Record<string, number | null>>({});
  const [live, setLive] = useState(false), [stuck, setStuck] = useState(false), [knife, setKnife] = useState<boolean | null>(null), [angle, setAngle] = useState(0);
  const seen = show === null ? null : designs[show], open = !seen && (knife ?? done), stage = seen?.kept ? seen.stage : bestAt(v);
  const s = useRef({ to: END, open: true, other: null as string | null, turn: 0, speed: 0, held: false, active: false, eye: null as Viewer | null, wake: () => {} }).current;

  useEffect(() => { // without WebGL2 the finished picture stands, with nothing to press
    const c = canvas.current!, quiet = calm(); let eye: Viewer; try { eye = s.eye = new Viewer(c, innerWidth < NARROW ? 34 : 60); } catch { setStuck(true); return; }
    let frame = 0, last = 0, idle = 0, first = true, gone = false;
    const step = (now: number) => {
      const dt = clamp((now - last) / 1000, 0, .05); last = now; let moving = false;
      const old = eye.time, far = Math.abs(s.to - old), gilding = far <= 1 && Math.floor(Math.min(old, s.to) + 1e-4) === WON - 1; // the sweep of gold is the event, so it takes its time
      if (far && (s.open || !eye.blade || quiet)) { // an open engine closes before it goes back in time
        eye.time = quiet ? s.to : old + Math.sign(s.to - old) * Math.min(far, dt * (gilding ? 1.15 : Math.max(2.8, far * 8))); }
      if (far) moving = true;
      if (far > .05 && !s.held && !eye.blade) { s.speed = 0; const home = Math.round(s.turn / ANGLES) * ANGLES; s.turn = quiet ? home : ease(s.turn, home, dt, 7); } // back to the angle every engine was rendered from; an open one stays as it was turned
      const b = s.open ? 1 : 0; if (s.open && !eye.blade && !eye.ready) eye.fetch(); else if (eye.blade !== b) { eye.blade = quiet || !s.open && far > 1 ? b : eye.blade + Math.sign(b - eye.blade) * Math.min(Math.abs(b - eye.blade), dt / .75); moving = true; }
      if (s.held && now - grip.current.t < 150) moving = true; // a hand that stops lets the engine settle, as letting go does
      else if (!s.held && Math.abs(s.speed) > .5) { s.turn += s.speed * dt; s.speed *= Math.exp(-3.2 * dt); moving = true; }
      else { s.speed = 0; eye.pose(s.turn); const to = s.turn + eye.stop(); if (!far && Math.abs(to - s.turn) > .001) { s.turn = quiet ? to : ease(s.turn, to, dt, 8); moving = true; } if (s.held) moving = true; }
      eye.pose(s.turn);
      if (s.other) eye.other = s.other; const o = s.other && eye.has(s.other) ? 1 : 0; if (eye.cover !== o) { eye.cover = quiet ? o : ease(eye.cover, o, dt, 18, .01); moving = true; }
      eye.straight = Math.abs(s.turn - Math.round(s.turn / ANGLES) * ANGLES) < .02; idle = moving ? 0 : idle + dt; eye.rest = idle > .9 && c.width > 560; // the sharp frame is only worth fetching when it can be seen
      if (eye.draw() && first) { first = false; setLive(true); }
      frame = s.active && (moving || idle < 1) ? requestAnimationFrame(step) : 0;
    };
    s.wake = () => { idle = 0; if (s.active && !frame && !gone) { last = performance.now(); frame = requestAnimationFrame(step); } }; eye.onload = s.wake;
    const fit = new ResizeObserver(() => { const w = Math.min(880, Math.round(c.clientWidth * sharpness())); if (w && c.width !== w) { c.width = w; c.height = Math.round(w * 1280 / 880); s.wake(); } }); fit.observe(c);
    // The finished engine holds the screen until its history has arrived.
    if (!quiet) { clock.wait = true; const all = Array.from({ length: STAGES }, (_, i) => `s/w/${i}-${i % ANGLES}`), late = new Promise((r) => setTimeout(r, 8000));
      void Promise.race([Promise.all(all.map((f) => eye.warm(f).catch(() => null))), late]).then(() => { all.reverse().forEach((f) => eye.want(f, false)); clock.wait = false; }); }
    return () => { gone = true; cancelAnimationFrame(frame); fit.disconnect(); clock.wait = false; };
  }, [clock, s]);
  useEffect(() => { s.to = stage; s.open = open; s.other = seen?.picture ?? null; s.active = active; if (s.other) s.eye?.want(s.other); s.wake(); }, [s, stage, open, seen, active]);
  useEffect(() => { if (stuck) hold(); }, [stuck, hold]);

  // Turning: the surface follows the finger, then coasts to the nearest rendered angle.
  const down = (e: Point) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); grip.current = { x: e.clientX, t: e.timeStamp }; s.held = true; s.speed = 0; hold(); look.pin(null); s.eye?.round(); s.wake(); };
  const drag = (e: Point) => { if (!s.held) return; const d = (e.clientX - grip.current.x) / (canvas.current!.clientWidth * .37 * (2 * Math.PI / 5 / ANGLES)), dt = Math.max(1, e.timeStamp - grip.current.t) / 1000; s.turn += d; s.speed = s.speed * .6 + (d / dt) * .4; grip.current = { x: e.clientX, t: e.timeStamp }; s.wake(); };
  const up = (e: Point) => { if (!s.held) return; s.held = false; s.speed = e.timeStamp - grip.current.t > 90 ? 0 : clamp(s.speed, -70, 70); s.wake(); };
  const nudge = (e: KeyboardEvent) => { const by = ({ ArrowRight: 1, ArrowLeft: -1, PageUp: 5, PageDown: -5 } as Record<string, number>)[e.key]; if (!by || !s.eye) return; e.preventDefault(); hold(); s.eye.pose(s.turn); s.turn += s.eye.stop(Math.sign(by)) + by - Math.sign(by); setAngle(Math.round(wrap(s.turn / ROUND * 360, 360))); s.wake(); };

  // The wall. The words change only when the picture has arrived, so the two never disagree.
  const reach = bestAt(v), grid = () => { const b = wall.current!, wide = innerWidth > NARROW; return { w: b.clientWidth, h: b.clientHeight, cols: wide ? 2 * EACH : 2, rows: wide ? STAGES / 2 : EACH / 2, from: wide ? 0 : reach * EACH }; };
  const find = (x: number, y: number) => { const g = grid(), c = Math.floor(x / g.w * g.cols), r = Math.floor(y / g.h * g.rows); if (c < 0 || r < 0 || c >= g.cols || r >= g.rows) return null; const i = g.from + r * g.cols + c; return i < designs.length && designs[i].stage <= reach ? i : null; };
  const place = (i: number): [number, number] | null => { const g = grid(), n = i - g.from; return n < 0 || n >= g.cols * g.rows || designs[i].stage > reach ? null : [(n % g.cols + .5) * g.w / g.cols, (Math.floor(n / g.cols) + .5) * g.h / g.rows]; };
  const wall$: Look = useMemo(() => {
    const when = (kind: string, set: (i: number | null) => void) => (i: number | null) => { aimed.current[kind] = i; const key = i === null ? null : designs[i].picture; if (!key || !s.eye) { set(i); return; } s.eye.want(key); s.eye.warm(key).then(() => { if (aimed.current[kind] === i) set(i); }, () => {}); };
    return { ...look, over: when('over', look.over), pin: when('pin', look.pin) };
  }, [look, s]);
  const point = usePoint(wall$, find, (way) => { const from = show ?? reach * EACH, at = place(from); return at && show !== null ? onward(designs.length, place, at, way, from) : from; });
  return (
    <div className="engine" data-live={live || undefined} data-still={stuck || undefined}>
      <div className="engine-view">
        <img src={file('still')} width={880} height={1280} alt="A gold rocket engine cut open. Cooling channels branch and twist around it like roots, and the violet section shows them running inside a thin wall." fetchPriority="high" />
        <canvas ref={canvas} width={880} height={1280} role="slider" tabIndex={0} aria-label="Turn the engine" aria-valuemin={0} aria-valuemax={360} aria-valuenow={angle} aria-valuetext={`${angle} degrees`} onPointerDown={down} onPointerMove={drag} onPointerUp={up} onPointerCancel={up} onKeyDown={nudge} />
      </div>
      <div className="engine-wall" ref={wall} aria-label={`${designs.length} engines the fleet designed. Arrow keys move between them.`} {...point}><Wall now={reach} on={show} lit={peek === null ? null : stageOf(peek)} /></div>
      {!seen && <button className="engine-knife" type="button" onPointerEnter={() => { s.eye?.fetch(); }} onClick={() => { hold(); setKnife(!open); if (!open) s.eye?.open(); }}>{open ? 'Close it' : 'Cut it open'}</button>}
    </div>
  );
}

const Wall = memo(function Wall({ now, on, lit }: { now: number; on: number | null; lit: number | null }) {
  return designs.map((d, i) => <i key={i} data-kept={d.kept || undefined} data-off={d.stage > now || undefined} data-now={d.stage === now || undefined} data-on={i === on || undefined} data-dim={(lit !== null && lit >= 0 && d.stage !== lit) || undefined} style={{ '--c': i % 12, '--r': Math.floor(i / 12) } as CSSProperties} />);
});

export default { run: engineRun, View };
