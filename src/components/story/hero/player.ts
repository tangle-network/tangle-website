// Plays run wall5 into every agent terminal under a root, in real seconds, from `from` to `to` and round again.
// New lines slide in and push the screen up; a lane that passed turns to its end state at its real second.
// With `clock`, the caller owns time (scroll scrubbing): the terminals seek to whatever second it returns, whenever
// `gate` allows (the caller holds text still while its camera moves).
import type { Lane } from './run';

type Term = { el: HTMLElement; lane: Lane; lines: HTMLElement; sec: HTMLElement | null; ix: number; byId: Map<string, HTMLElement> };

function line(id: string, k: string, text: string, done: number, fresh: boolean) {
  const d = document.createElement('div');
  d.className = fresh ? 'ln in' : 'ln';
  d.dataset.k = k;
  d.dataset.id = id;
  d.dataset.done = String(done);
  d.innerHTML = '<i></i><span class="tx"></span>';
  (d.lastChild as HTMLElement).textContent = text;
  return d;
}

export function play(root: HTMLElement, opts: { clock?: () => number; gate?: () => boolean } = {}) {
  // Text changes repaint a terminal, so the terminals take a new second at most four times a second, and only while
  // their section is on screen.
  const HZ = 250;
  let seen = true;
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; }).observe(root);
  const data = root.querySelector('script.tui-data');
  if (!data) return;
  const { lanes, from, to } = JSON.parse(data.textContent || '{}') as { lanes: Lane[]; from: number; to: number };
  const terms: Term[] = [...root.querySelectorAll<HTMLElement>('.tui[data-lane]')].map((el) => {
    const lane = lanes.find((l) => l.key === el.dataset.lane)!;
    return { el, lane, lines: el.querySelector<HTMLElement>('.tui-lines')!, sec: el.querySelector('.el'), ix: 0, byId: new Map() };
  });
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !terms.length) return;

  let at = -1;
  const advance = (t: number, animate: boolean) => {
    if (t < at) {
      for (const term of terms) { term.lines.textContent = ''; term.byId.clear(); term.ix = 0; term.el.dataset.state = 'run'; }
      at = -1;
      animate = false;
    }
    for (const term of terms) {
      const { lane } = term;
      let added = 0;
      while (term.ix < lane.ev.length && lane.ev[term.ix][0] <= t) {
        const [, id, k, text, done] = lane.ev[term.ix++];
        const old = term.byId.get(id);
        if (old) { (old.lastChild as HTMLElement).textContent = text; old.dataset.done = String(done); continue; }
        const n = line(id, k, text, done, animate);
        term.byId.set(id, n);
        term.lines.append(n);
        added += 1;
      }
      if (added && animate) {
        // Push the screen up by what was added, then glide it home.
        const h = (term.lines.lastElementChild as HTMLElement).offsetHeight * added;
        term.lines.style.transition = 'none';
        term.lines.style.transform = `translateY(${h}px)`;
        term.lines.offsetHeight;
        term.lines.style.transition = '';
        term.lines.style.transform = '';
      }
      while (term.lines.childElementCount > 14) term.lines.firstElementChild!.remove();
      const pass = lane.end !== null && t >= lane.end;
      const st = pass ? 'pass' : 'run';
      if (term.el.dataset.state !== st) term.el.dataset.state = st;
      if (term.sec && Math.floor(t) !== Math.floor(at)) term.sec.textContent = `${Math.floor(t)}s`;
    }
    at = t;
  };
  // Hold the terminals' first frame as rendered on the server, then take over.
  for (const term of terms) term.lines.textContent = '';
  advance(from, false);

  let t = from;
  let last = 0;
  let drawnAt = 0;
  const step = (now: number) => {
    requestAnimationFrame(step);
    if (!seen) { last = now; return; }
    if (opts.clock) {
      if (now - drawnAt < HZ || (opts.gate && !opts.gate())) return;
      drawnAt = now;
      const c = Math.min(to, Math.max(from, opts.clock()));
      if (Math.abs(c - at) > 0.01) advance(c, false);
      return;
    }
    if (opts.gate && !opts.gate()) { last = now; return; }
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    t += dt;
    if (now - drawnAt < HZ && t < to) return;
    drawnAt = now;
    if (t >= to) {
      root.classList.add('tui-wrap');
      setTimeout(() => { advance(from, false); root.classList.remove('tui-wrap'); }, 420);
      t = from;
      return;
    }
    advance(t, true);
  };
  requestAnimationFrame(step);
}
