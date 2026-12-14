// Plays a recorded run on a loop without a click. A stage declares its loop length in ms; children
// declare when they appear (data-at, data-until), numbers that count between two values
// (data-count with data-from, data-to, data-t0, data-t1), text that types (data-type) and lines
// that draw (data-draw). It pauses off screen, and with reduced motion it shows the finished state.

type Item = { el: HTMLElement | SVGElement; at: number; until: number; on: boolean };
type Count = { el: HTMLElement; from: number; to: number; t0: number; t1: number; fmt: string; last: string };
type Typer = { el: HTMLElement; text: string; t0: number; t1: number; n: number };
type Draw = { el: SVGGeometryElement; t0: number; t1: number; last: number };

const num = (value: string | undefined, fallback = 0) => (value === undefined || value === '' ? fallback : Number(value));
const format = (fmt: string, v: number) => {
  if (fmt === 's1') return `${(v / 1000).toFixed(1)} s`;
  if (fmt === 'clock') return `${Math.floor(v / 60000)}:${String(Math.floor(v / 1000) % 60).padStart(2, '0')}`;
  if (fmt.startsWith('usd')) return `$${v.toFixed(Number(fmt.slice(3)) || 2)}`;
  return String(Math.round(v));
};
const progress = (t: number, t0: number, t1: number) => (t1 <= t0 ? (t >= t0 ? 1 : 0) : Math.min(1, Math.max(0, (t - t0) / (t1 - t0))));

export function mount(stage: HTMLElement) {
  const loop = num(stage.dataset.loop, 8000);
  const items: Item[] = [...stage.querySelectorAll<HTMLElement>('[data-at]')].map((el) => ({
    el, at: num(el.dataset.at), until: num(el.dataset.until, Infinity), on: false,
  }));
  const counts: Count[] = [...stage.querySelectorAll<HTMLElement>('[data-count]')].map((el) => ({
    el, from: num(el.dataset.from), to: num(el.dataset.to), t0: num(el.dataset.t0), t1: num(el.dataset.t1), fmt: el.dataset.count!, last: '',
  }));
  const typers: Typer[] = [...stage.querySelectorAll<HTMLElement>('[data-type]')].map((el) => ({
    el, text: el.dataset.type!, t0: num(el.dataset.t0), t1: num(el.dataset.t1), n: -1,
  }));
  const draws: Draw[] = [...stage.querySelectorAll<SVGGeometryElement>('[data-draw]')].map((el) => ({
    el, t0: num(el.dataset.t0), t1: num(el.dataset.t1), last: -1,
  }));

  const render = (t: number) => {
    for (const item of items) {
      const on = t >= item.at && t < item.until;
      if (on !== item.on) { item.el.classList.toggle('is-on', on); item.on = on; }
    }
    for (const c of counts) {
      const text = format(c.fmt, c.from + (c.to - c.from) * progress(t, c.t0, c.t1));
      if (text !== c.last) { c.el.textContent = text; c.last = text; }
    }
    for (const w of typers) {
      const n = Math.round(w.text.length * progress(t, w.t0, w.t1));
      if (n !== w.n) { w.el.textContent = w.text.slice(0, n); w.n = n; }
    }
    for (const d of draws) {
      const p = Math.round(progress(t, d.t0, d.t1) * 1000) / 1000;
      if (p !== d.last) { d.el.style.strokeDashoffset = String(1 - p); d.last = p; }
    }
  };

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    render(num(stage.dataset.still, loop - 1));
    return;
  }

  let visible = false;
  let raf = 0;
  let origin = 0; // performance.now() at loop time 0
  let pausedAt = 0;
  const frame = (now: number) => {
    render((now - origin) % loop);
    raf = requestAnimationFrame(frame);
  };
  const start = () => {
    if (raf) return;
    origin = performance.now() - pausedAt;
    raf = requestAnimationFrame(frame);
  };
  const stop = () => {
    if (!raf) return;
    cancelAnimationFrame(raf);
    raf = 0;
    pausedAt = (performance.now() - origin) % loop;
  };
  render(0);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !document.hidden) start(); else stop();
  }, { threshold: 0.15 }).observe(stage);
  document.addEventListener('visibilitychange', () => (document.hidden || !visible ? stop() : start()));
}

export function mountAll(root: ParentNode = document) {
  root.querySelectorAll<HTMLElement>('[data-loop]').forEach(mount);
}
