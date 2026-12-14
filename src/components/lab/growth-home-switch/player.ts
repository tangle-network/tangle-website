// Replays a recorded run on a fixed cycle. The server-rendered page already shows the
// finished run; this script only rewinds it and plays it again while it is on screen.
// Every change is a class toggle (opacity/transform in CSS) or a short text update.

type Tick = { el: HTMLElement; at: number; dur: number; to: number; digits: number; prefix: string };
type Typed = { el: HTMLElement; at: number; dur: number; text: string };

function clockAt(map: [number, number][], t: number): number {
  if (t <= map[0][0]) return map[0][1];
  for (let i = 1; i < map.length; i++) {
    const [t1, r1] = map[i];
    const [t0, r0] = map[i - 1];
    if (t <= t1) return r0 + ((t - t0) / (t1 - t0)) * (r1 - r0);
  }
  return map[map.length - 1][1];
}

function setup(root: HTMLElement) {
  const cycle = Number(root.dataset.cycle ?? 8000);
  // [data-at] turns an element on; an optional [data-off] turns it off again later in the cycle.
  const steps = [...root.querySelectorAll<HTMLElement>('[data-at],[data-off]')].map((el) => ({
    el,
    at: Number(el.dataset.at ?? 0),
    off: Number(el.dataset.off ?? Infinity),
    on: false,
    gone: false,
  }));
  const ticks: Tick[] = [...root.querySelectorAll<HTMLElement>('[data-tick]')].map((el) => ({
    el,
    at: Number(el.dataset.tickAt ?? el.dataset.at ?? 0),
    dur: Number(el.dataset.tickDur ?? 600),
    to: Number(el.dataset.tick),
    digits: Number(el.dataset.digits ?? 4),
    prefix: el.dataset.prefix ?? '$',
  }));
  const typed: Typed[] = [...root.querySelectorAll<HTMLElement>('[data-type-dur]')].map((el) => ({
    el,
    at: Number(el.dataset.typeAt ?? el.dataset.at ?? 0),
    dur: Number(el.dataset.typeDur),
    text: el.textContent ?? '',
  }));
  const clocks = [...root.querySelectorAll<HTMLElement>('[data-clock]')].map((el) => ({
    el,
    map: (el.dataset.clock ?? '0:0')
      .split(',')
      .map((pair) => pair.split(':').map(Number) as [number, number]),
    last: '',
  }));
  const pause = root.querySelector<HTMLButtonElement>('[data-pause]');

  let start = 0;
  let pausedAt = 0;
  let frame = 0;
  let visible = false;
  let userPaused = false;

  const render = (t: number) => {
    for (const s of steps) {
      const on = t >= s.at;
      if (on !== s.on) {
        s.on = on;
        s.el.classList.toggle('is-on', on);
      }
      const gone = t >= s.off;
      if (gone !== s.gone) {
        s.gone = gone;
        s.el.classList.toggle('is-off', gone);
      }
    }
    for (const k of ticks) {
      const p = Math.min(1, Math.max(0, (t - k.at) / k.dur));
      const text = k.prefix + (k.to * p).toFixed(k.digits);
      if (k.el.textContent !== text) k.el.textContent = text;
    }
    for (const w of typed) {
      const p = Math.min(1, Math.max(0, (t - w.at) / w.dur));
      const text = w.text.slice(0, Math.round(w.text.length * p));
      if (w.el.textContent !== text) w.el.textContent = text;
    }
    for (const c of clocks) {
      const text = (clockAt(c.map, t) / 1000).toFixed(2) + ' s';
      if (text !== c.last) {
        c.last = text;
        c.el.textContent = text;
      }
    }
  };

  const loop = (now: number) => {
    const t = (now - start) % cycle;
    render(t);
    frame = requestAnimationFrame(loop);
  };

  const play = () => {
    if (frame || userPaused || !visible) return;
    start = performance.now() - pausedAt;
    frame = requestAnimationFrame(loop);
  };
  const stop = () => {
    if (!frame) return;
    cancelAnimationFrame(frame);
    frame = 0;
    pausedAt = (performance.now() - start) % cycle;
  };

  root.classList.add('js-play');
  render(0);

  new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting;
      if (visible) play();
      else stop();
    },
    { threshold: 0.25 },
  ).observe(root);

  pause?.addEventListener('click', () => {
    userPaused = !userPaused;
    pause.setAttribute('aria-pressed', String(userPaused));
    pause.textContent = userPaused ? 'Play' : 'Pause';
    if (userPaused) stop();
    else play();
  });
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!reduced) document.querySelectorAll<HTMLElement>('[data-loop]').forEach(setup);
