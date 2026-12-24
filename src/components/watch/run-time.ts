export type WatchStep = {
  atMs: number; title: string; detail: string;
  /** What the agent's own log has for this step: the command, and the line it printed once it was done. */
  log: { command: string; result?: string; doneMs?: number };
  /** Nothing happens in it but waiting, so the time-lapse passes over it quickly. */
  brief?: boolean;
};
/** What the new test did from each moment on. */
export type TestState = 'none' | 'failing' | 'passing';
export type TestSpan = { atMs: number; state: TestState };

/** 0:28, 12:40, 55:03: a moment of the run. */
export const at = (ms: number) => `${Math.floor(ms / 60_000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

/** The time-lapse: a step plays for 2.6 to 6.5 s whatever its real length (a wait for 1.6 s), and the clock sweeps the real time. */
export function lapse(steps: WatchStep[], endMs: number) {
  const marks = [...new Set([...steps.map(step => step.atMs), endMs])];
  let played = 0;
  const points = marks.map((real, index) => {
    const wait = index > 0 && steps.find(step => step.atMs === marks[index - 1])?.brief;
    if (index) played += wait ? 1600 : Math.min(6500, Math.max(2600, (real - marks[index - 1]) / 45));
    return { real, played };
  });
  const map = (from: 'real' | 'played', to: 'real' | 'played', value: number) => {
    const next = points.findIndex(point => point[from] > value);
    if (next === 0) return points[0][to];
    if (next < 0) return points.at(-1)![to];
    const a = points[next - 1], b = points[next];
    return a[to] + (value - a[from]) / (b[from] - a[from]) * (b[to] - a[to]);
  };
  return { totalMs: played, real: (value: number) => map('played', 'real', value), played: (value: number) => map('real', 'played', value) };
}
