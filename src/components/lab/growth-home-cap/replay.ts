// Plays the recorded run on a loop: the clock runs from the first agent start to the stop, then holds.
// It pauses off screen and in a hidden tab, and shows the finished state at once for reduced motion.
export type Sample = { t: number; usd: number };
export type RunData = { samples: Sample[]; cancelAt: number; stopAt: number; agents: { id: string; stopAt: number }[] };
export type Frame = { t: number; usd: number; stopping: boolean; stopped: boolean; done: Set<string>; progress: number };

export const LOOP_MS = 8000;
const RUN_FROM = 300;
const RUN_TO = 5700;
const STOP_TO = 6100;

export function spentAt(samples: Sample[], t: number) {
  if (t <= samples[0].t) return samples[0].usd;
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1], b = samples[i];
    if (t <= b.t) return a.usd + (b.usd - a.usd) * (t - a.t) / (b.t - a.t);
  }
  return samples[samples.length - 1].usd;
}

export function frameAt(data: RunData, ms: number): Frame {
  let t: number;
  if (ms < RUN_FROM) t = 0;
  else if (ms < RUN_TO) t = data.cancelAt * (ms - RUN_FROM) / (RUN_TO - RUN_FROM);
  else if (ms < STOP_TO) t = data.cancelAt + (data.stopAt - data.cancelAt) * (ms - RUN_TO) / (STOP_TO - RUN_TO);
  else t = data.stopAt;
  const done = new Set(data.agents.filter((a) => a.stopAt <= t && t >= data.cancelAt).map((a) => a.id));
  return {
    t,
    usd: spentAt(data.samples, Math.min(t, data.samples[data.samples.length - 1].t)),
    stopping: t >= data.cancelAt,
    stopped: t >= data.stopAt,
    done,
    progress: Math.min(1, t / data.cancelAt),
  };
}

export const clock = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export function play(root: HTMLElement, data: RunData, render: (frame: Frame) => void) {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  if (still.matches) { render(frameAt(data, LOOP_MS - 1)); root.dataset.state = 'still'; return; }
  let visible = false;
  let raf = 0;
  let elapsed = 0;
  let last = 0;
  const tick = (now: number) => {
    if (last) elapsed = (elapsed + now - last) % LOOP_MS;
    last = now;
    render(frameAt(data, elapsed));
    raf = requestAnimationFrame(tick);
  };
  const sync = () => {
    const run = visible && !document.hidden;
    if (run && !raf) { last = 0; raf = requestAnimationFrame(tick); }
    if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
    root.dataset.state = run ? 'playing' : 'paused';
  };
  render(frameAt(data, 0));
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }, { threshold: 0.15 }).observe(root);
  document.addEventListener('visibilitychange', sync);
}
