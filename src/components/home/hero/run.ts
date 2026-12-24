/* The hero's contract. A run is one invented problem climbed over forty versions of the fleet's own tools; a scene draws what the
   fleet made. Hero.tsx owns the clock, the time strip, the numbers and the reading line, so a new example needs only a Run and a View. */
import type { ComponentType } from 'react';

export const V = 40;
export interface ClimbStep { text: string; score: number; /** a tool or check the fleet keeps from here on, named under the strip */ tool?: string; undone?: boolean }
export interface Fact { name: string; value: string; unit?: string; note?: string; /** the widest it gets: its room is kept, so the figures beside it stand still */ wide?: string }
/** One result somebody points at. Its own numbers take the place of the run's. */
export interface Reading { label: string; text: string; facts?: Fact[]; tone?: 'good' | 'bad' | 'best' }
export interface Run {
  /** The prompt. A new line in it is a new line on the note, and so for a figure's name. */
  goal: string; link?: { text: string; href: string };
  low?: boolean; range: [number, number]; target: { at: number; label: string; beaten: string };
  /** Index 0 is unused: versions count from 1. */
  steps: ClimbStep[];
  /** What a version bought over the best before it, in words. */
  gain(v: number, was: number): string;
  facts(v: number): Fact[];
  /** Who is at work and what they threw away, counted from what the scene draws. It stays up while one result is read. */
  crew?(v: number): Fact[];
  read(i: number, v: number): Reading | null;
  /** The result shown when the climb is over and nobody points. */
  last?: number;
  /** Time runs backwards on screen before the climb starts again. */
  rewinds?: boolean;
}
/** `t` runs from 1 to V. A scene that is still loading sets `wait`, and the climb holds. */
export interface Clock { t: number; on: Set<(t: number) => void>; wait?: boolean }
export interface Look { over(i: number | null): void; pin(i: number | null): void; pinned: number | null }
export interface ViewProps {
  /** the version on show, and one the reader points at under the strip */ v: number; peek: number | null; clock: Clock;
  /** the result being read */ show: number | null; look: Look;
  active: boolean; done: boolean; still: boolean; /** stop the climb */ hold(): void;
}
export interface Scene { run: Run; View: ComponentType<ViewProps> }

/** For every version: the best one so far, and the version that first beat the target. */
export const climb = (run: Run) => {
  const best = [0, 1], better = (a: number, b: number) => (run.low ? a < b : a > b); let cross = V;
  for (let v = 2; v <= V; v++) best[v] = !run.steps[v].undone && better(run.steps[v].score, run.steps[best[v - 1]].score) ? v : best[v - 1];
  for (let v = V; v; v--) if (better(run.steps[best[v]].score, run.target.at)) cross = v;
  return { best, cross };
};
/** `-` marks a version that made things worse and was undone; `[Name]` a tool the fleet keeps. */
export const steps = (lines: string[], score: (v: number) => number): ClimbStep[] => [{ text: '', score: 0 }, ...lines.map((line, k) => {
  const [, undone, tool, text] = /^(-)?(?:\[(.+?)\])?\s*(.*)$/.exec(line)!; return { text, tool, undone: !!undone, score: score(k + 1) };
})];
