// A finished thing to take apart. The page shows a still of it; the shapes load the first time a hand comes near, and the live
// picture then takes the still's place. Nothing lies on top of it: the controls and the words about a part sit underneath.
import { useCallback, useEffect, useRef, useState } from 'react';
import { SegmentedControl } from '@tangle-network/ui/primitives';
import type { Pack, Stage } from './model/render.js';
import './model.css';

/** Names and one-line notes, each text stored once. A part whose note is held back has -1, and the page says so. */
interface Words { S: string[]; groups: string[]; gr: number[]; nm: number[]; fn: number[]; ex: number[] }
/** Who drew a group of parts, with the way to that agent's own record. `only` limits it to parts whose name matches. */
export interface Drew { group: string; name: string; href: string; only?: string }
interface Props { src: string; poster: string; width: number; height: number; alt: string; name: string; hint?: string; drew?: Drew[] }
type Mode = 'whole' | 'apart' | 'cut';
type Dir = [number, number, number];
const VIEW: Record<Mode, Dir> = { whole: [.62, .42, .95], apart: [.62, .34, .95], cut: [1, .2, .42] };
const ease = (t: number) => (t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

/** The live picture, kept out of React: it draws only when something changed. */
async function start(canvas: HTMLCanvasElement, src: string, progress: (share: number) => void) {
  const [gl, pack] = await Promise.all([import('./model/render.js'), fetch(src).then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.json() as Promise<Pack>; })]);
  progress(.2);
  const words = await gl.text(pack.words) as Words, shapes = await gl.unpack(pack, (k) => progress(.2 + .8 * k));
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, style = getComputedStyle(canvas);
  // The outside leaves first, so a pull opens the thing from the skin inwards.
  const far = Array.from({ length: pack.parts }, (_, i) => Math.hypot(words.ex[i * 3], words.ex[i * 3 + 1], words.ex[i * 3 + 2])), most = Math.max(...far) || 1;
  const s: Stage = gl.make(canvas, shapes, pack, { ex: words.ex, at: far.map((d) => 1 - d / most) }, style.accentColor, 'white');
  const everyone = Array.from({ length: s.n }, (_, i) => i);
  // A page scrolls under a finger or a wheel. Sideways drags turn the model; a press on a part goes closer.
  s.oc.enableZoom = false; s.oc.enablePan = false; canvas.style.touchAction = 'pan-y pinch-zoom';

  let dirty = true, frame = 0, on = true, wide = 1, tall = 1, shade = 0, quick = 1, slow = 0, idle = 0, last = 0;
  let trip: { from: number; ms: number; step(k: number): void; done?(): void } | null = null;
  const go = (ms: number, step: (k: number) => void, done?: () => void) => { if (calm || !ms) { step(1); done?.(); trip = null; dirty = true; return; } trip = { from: performance.now(), ms, step, done }; };

  /** Where the camera stands to hold these parts, looking from `dir`. */
  const frameOf = (list: number[], dir: Dir | null, pad: number) => {
    const at: number[] = [];
    for (const i of list) { const b = s.reach(i); for (let c = 0; c < 8; c++) at.push(c & 1 ? b.min.x : b.max.x, c & 2 ? b.min.y : b.max.y, c & 4 ? b.min.z : b.max.z); }
    const d = (dir ? new gl.Vector3(...dir) : s.cam.position.clone().sub(s.oc.target)).normalize(), right = new gl.Vector3().crossVectors(new gl.Vector3(0, 1, 0), d).normalize(), up = new gl.Vector3().crossVectors(d, right);
    const t = Math.tan(s.cam.fov * Math.PI / 360) / pad, tx = t * s.cam.aspect; let xa = -1e9, xb = -1e9, ya = -1e9, yb = -1e9, near = -1e9, back = 1e9;
    for (let i = 0; i < at.length; i += 3) {
      const x = at[i] * right.x + at[i + 1] * right.y + at[i + 2] * right.z, y = at[i] * up.x + at[i + 1] * up.y + at[i + 2] * up.z, z = at[i] * d.x + at[i + 1] * d.y + at[i + 2] * d.z;
      xa = Math.max(xa, x + z * tx); xb = Math.max(xb, -x + z * tx); ya = Math.max(ya, y + z * t); yb = Math.max(yb, -y + z * t); near = Math.max(near, z); back = Math.min(back, z);
    }
    const z = Math.max((xa + xb) / 2 / tx, (ya + yb) / 2 / t, near + s.L * .02), mid = (near + back) / 2;
    return { target: new gl.Vector3().addScaledVector(right, (xa - xb) / 2).addScaledVector(up, (ya - yb) / 2).addScaledVector(d, mid), reach: z - mid, dir: d };
  };
  type Place = ReturnType<typeof frameOf>;
  const here = (): Place => { const v = s.cam.position.clone().sub(s.oc.target); return { target: s.oc.target.clone(), reach: v.length(), dir: v.normalize() }; };
  const move = (a: Place, b: Place, k: number) => { s.oc.target.lerpVectors(a.target, b.target, k); s.cam.position.copy(s.oc.target).addScaledVector(a.dir.clone().lerp(b.dir, k).normalize(), a.reach + (b.reach - a.reach) * k); s.oc.update(); };

  let mode: Mode = 'whole', lit = -1;
  const pull = (k: number) => { s.U.uPull.value = k; s.U.uSpread.value = wide > tall ? .5 : .8; s.floor.visible = k < .5; shade = 2; dirty = true; };
  const cut = (k: number) => { s.cut(k ? 'x' : '', k); shade = 2; dirty = true; };
  const light = (part: number) => { lit = part; s.light(part); dirty = true; };
  const slide = (k: number) => { trip = null; if (mode === 'apart') pull(k); else if (mode === 'cut') cut(k); };
  /** Go to a way of looking. `tell` reports how far the slider has got while it moves by itself. */
  const show = (next: Mode, tell: (k: number) => void) => {
    const pulled = s.U.uPull.value, was = mode; light(-1); mode = next; if (was === 'cut' && next !== 'cut') cut(0);
    const from = here(), to = next === 'apart' ? 1 : 0; pull(to); const place = frameOf(everyone, VIEW[next], 1.04); pull(pulled);
    const half = .5; go(next === 'apart' || pulled ? 1900 : 1300, (k) => { const e = ease(k); move(from, place, e); if (pulled !== to) pull(pulled + (to - pulled) * e); if (next === 'cut') cut(half * e); tell(next === 'cut' ? half * e : next === 'apart' ? e : 0); });
  };
  const near = (part: number) => { const b = s.reach(part), size = b.getSize(new gl.Vector3()).length(), from = here(), place = frameOf([part], null, 1.2); place.reach = Math.max(place.reach, size * 2.2, s.L * .32); go(700, (k) => move(from, place, ease(k))); };
  const back = () => { light(-1); const from = here(), place = frameOf(everyone, null, 1.04); go(700, (k) => move(from, place, ease(k))); };
  const turn = (x: number, y: number) => { trip = null; const v = s.cam.position.clone().sub(s.oc.target), side = new gl.Vector3().crossVectors(new gl.Vector3(0, 1, 0), v).normalize(); v.applyAxisAngle(new gl.Vector3(0, 1, 0), x); if (Math.abs(v.clone().normalize().y + y) < .96) v.applyAxisAngle(side, -y); s.cam.position.copy(s.oc.target).add(v); s.oc.update(); dirty = true; };

  const fit = () => { const box = canvas.parentElement!.getBoundingClientRect(); if (!box.width || !box.height) return; wide = box.width; tall = box.height; s.size(wide, tall); dirty = true; };
  const tick = (now: number) => {
    frame = requestAnimationFrame(tick); if (!on || document.hidden) return;
    const dt = now - last; last = now;
    if (trip) { const t = trip, k = Math.min(1, (now - t.from) / t.ms); t.step(k); if (k === 1 && trip === t) { trip = null; t.done?.(); } dirty = true; }
    if (s.oc.update()) dirty = true;
    if (!dirty) { // sharpen and settle the shadows once nothing moves
      if (++idle === 12 && quick < 1) { quick = s.q = 1; s.size(wide, tall); dirty = true; } else if (shade) { shade = 0; s.r.shadowMap.needsUpdate = true; dirty = true; } else return;
    } else { idle = 0; if (dt > 34 && dt < 400) { if (++slow > 6 && quick > .6) { slow = 0; quick = s.q = Math.max(.6, quick * .8); s.size(wide, tall); } } else slow = 0; }
    dirty = false; s.draw();
  };
  fit(); const first = frameOf(everyone, VIEW.whole, 1.04); move(first, first, 1); s.r.shadowMap.needsUpdate = true; s.draw();
  const sized = new ResizeObserver(() => { fit(); if (!trip && lit < 0) { const p = frameOf(everyone, null, 1.04); move(p, p, 1); } }); sized.observe(canvas.parentElement!);
  const seen = new IntersectionObserver(([e]) => { on = e.isIntersecting; dirty = true; }); seen.observe(canvas);
  frame = requestAnimationFrame(tick);
  return {
    show, slide, near, back, turn, light,
    pick: (x: number, y: number) => { const r = canvas.getBoundingClientRect(); return s.pick(x - r.left, y - r.top); },
    about: (part: number) => ({ name: words.S[words.nm[part]] ?? '', group: words.groups[words.gr[part]], line: words.S[words.fn[part]] ?? 'Its note is kept private.' }),
    stop: () => { cancelAnimationFrame(frame); sized.disconnect(); seen.disconnect(); s.dispose(); },
  };
}
type Live = Awaited<ReturnType<typeof start>>;

export default function Model({ src, poster, width, height, alt, name, hint = 'Pick a part to see its name and the agent that designed it.', drew = [] }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null), live = useRef<Live | null>(null), asked = useRef<Promise<Live> | null>(null), down = useRef<[number, number, number] | null>(null);
  const [state, setState] = useState<'still' | 'loading' | 'live' | 'failed'>('still'), [share, setShare] = useState(0);
  const [mode, setMode] = useState<Mode>('whole'), [at, setAt] = useState(0), [part, setPart] = useState<ReturnType<Live['about']> | null>(null);

  const load = useCallback(() => asked.current ??= (async () => {
    setState('loading');
    try { live.current = await start(canvas.current!, src, setShare); setState('live'); return live.current; }
    catch (error) { asked.current = null; setState('failed'); throw error; }
  })(), [src]);
  const ready = useCallback((then?: (l: Live) => void) => { load().then((l) => then?.(l), () => {}); }, [load]);
  useEffect(() => () => live.current?.stop(), []);

  const choose = (next: Mode) => { setMode(next); setPart(null); ready((l) => l.show(next, setAt)); };
  const press = (x: number, y: number) => ready((l) => { const i = l.pick(x, y); if (i < 0) { if (part) { l.back(); setPart(null); } return; } l.light(i); if (mode !== 'cut') l.near(i); setPart(l.about(i)); });
  const by = part && drew.find((d) => d.group === part.group && (!d.only || new RegExp(d.only, 'i').test(part.name)));
  const leave = () => { live.current?.back(); setPart(null); };
  return (
    <figure className="cs-model" data-state={state}>
      <div className="cs-model-stage" style={{ aspectRatio: `${width} / ${height}` }} onPointerEnter={(e) => { if (e.pointerType === 'mouse') ready(); }}>
        <img src={poster} width={width} height={height} alt={alt} fetchPriority="high" decoding="async" />
        <canvas ref={canvas} tabIndex={0} role="img" aria-label={`${name} in three dimensions. Arrow keys turn it.`}
          onFocus={() => ready()}
          onPointerDown={(e) => { down.current = [e.clientX, e.clientY, e.timeStamp]; }}
          onPointerUp={(e) => { const d = down.current; down.current = null; if (d && Math.hypot(e.clientX - d[0], e.clientY - d[1]) < 6 && e.timeStamp - d[2] < 500) press(e.clientX, e.clientY); }}
          onKeyDown={(e) => {
            const step = { ArrowLeft: [-.12, 0], ArrowRight: [.12, 0], ArrowUp: [0, .1], ArrowDown: [0, -.1] }[e.key];
            if (step) { e.preventDefault(); ready((l) => l.turn(step[0], step[1])); }
            if (e.key === 'Escape' && part) { e.preventDefault(); leave(); }
          }} />
      </div>
      <figcaption className="cs-model-bar">
        <SegmentedControl<Mode> aria-label={`Ways to look at ${name}`} value={mode} onValueChange={choose} size="lg" options={[{ value: 'whole', label: 'Whole' }, { value: 'apart', label: 'Taken apart' }, { value: 'cut', label: 'Cut open' }]} />
        {mode !== 'whole' && <label className="cs-slide"><span>{mode === 'apart' ? 'Together' : 'Outside'}</span><input type="range" min={0} max={1000} value={Math.round(at * 1000)} aria-label={mode === 'apart' ? 'How far apart' : 'How deep the cut is'} onChange={(e) => { const k = +e.target.value / 1000; setAt(k); live.current?.slide(k); }} /><span>{mode === 'apart' ? 'Apart' : 'Through'}</span></label>}
        <p aria-live="polite">
          {state === 'failed' ? 'This browser could not draw the model in three dimensions.'
            : state === 'loading' ? <span className="cs-model-wait"><i style={{ transform: `scaleX(${share})` }} />Loading the model</span>
            : part ? <><b>{part.name}</b> {part.line} {by && <>The <a className="site-link" href={by.href}>{by.name}</a> agent designed it. </>}<button type="button" className="site-link" onClick={leave}>Show it whole</button></> : hint}
        </p>
      </figcaption>
    </figure>
  );
}
