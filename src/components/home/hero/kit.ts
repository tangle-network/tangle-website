/* Small things every scene needs: repeatable chance, easing and numbers in words. */
export const clamp = (n: number, a = 0, b = 1) => Math.min(b, Math.max(a, n));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const wrap = (n: number, m: number) => ((n % m) + m) % m;
/** Closes on a value at a steady rate, whatever the frame rate, and lands on it. */
export const ease = (from: number, to: number, dt: number, rate: number, near = .002) => { const n = to + (from - to) * Math.exp(-rate * dt); return Math.abs(n - to) < near ? to : n; };
export const say = (n: number) => n.toLocaleString('en-US');

/** The same number in 0..1 for the same input, always. */
export const hash = (n: number) => { let t = Math.imul(n + 0x6d2b79f5, 0x5bd1e995); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const stream = (seed: number) => { let k = seed * 7919; return () => hash(k++); };
export const choose = <T,>(r: number, list: readonly T[]) => list[Math.min(list.length - 1, Math.floor(r * list.length))];
export const weigh = <T extends string>(r: number, weights: Partial<Record<T, number>>): T => {
  const all = Object.entries(weights) as [T, number][]; let left = r * all.reduce((a, [, w]) => a + w, 0);
  for (const [k, w] of all) if ((left -= w) <= 0) return k;
  return all[all.length - 1][0];
};

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const sharpness = () => Math.min(2, devicePixelRatio || 1);
/** A colour token as three numbers in 0..1, for a canvas. */
export const token = (at: HTMLElement, name: string) => { const probe = document.createElement('i'); probe.style.color = `var(${name})`; at.append(probe); const c = getComputedStyle(probe).color.match(/[\d.]+/g)!.slice(0, 3).map((n) => +n / 255); probe.remove(); return c; };
export const fract = (n: number) => n - Math.floor(n);
