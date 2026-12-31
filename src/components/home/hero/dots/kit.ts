import type { ComponentType } from 'react';
import { V } from '../run';

/** One mark for every record, the same number in every example. */
export const N = 6000;
/** 0 not checked yet, 1 wrong, 2 right. */
export type Mark = 0 | 1 | 2;
/** Where every mark should be, what it says, and how large it is. `out` marks are off the picture. */
export interface Aim { x: Float32Array; y: Float32Array; mark: Uint8Array; out: Uint8Array; r: number }
export interface Example {
  label: string;
  /** Marks this version changed. */
  moved(i: number, v: number): boolean;
  place(v: number, w: number, h: number, aim: Aim): void;
  /** Lines from a mark to the ones that rest on it. */
  links?(i: number, v: number): number[];
  /** Whatever the picture needs besides its marks: names, and results that are not a mark. */
  Over: ComponentType<{ v: number; w: number; h: number }>;
  /** A result that is not a mark, numbered below zero. */
  extra?: { find(x: number, y: number, v: number, w: number, h: number): number | null; at(i: number, w: number, h: number): [number, number, number] };
}
/** Counts what each version got right and what it turned. */
export function tally(good: (i: number, v: number) => boolean) {
  const share = [0], up = [0];
  for (let v = 1; v <= V; v++) { let n = 0, u = 0; for (let i = 0; i < N; i++) { const now = good(i, v); if (now) { n++; if (v === 1 || !good(i, v - 1)) u++; } } share[v] = n; up[v] = u; }
  return { share, up };
}
