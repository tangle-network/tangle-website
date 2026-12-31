import type { Box3, PerspectiveCamera, Vector3 } from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';
export { Box3, Vector3 } from 'three';

/** What scripts outside this repo pack from a finished model: shapes shared by many parts stored once, in display units. */
export interface Pack { step: number; zUp: boolean; mats: [string, number, number, number, number, number][]; n: number; meshes: number; parts: number; bin: Record<string, string>; words: string }
export interface Shapes { boxes: Float32Array; matOf: Uint8Array }
export interface Stage {
  cam: PerspectiveCamera; oc: OrbitControls; C: Vector3; L: number; all: Box3; n: number; phone: boolean; q: number;
  U: { uPull: { value: number }; uSpread: { value: number } }; r: { shadowMap: { needsUpdate: boolean } }; floor: { visible: boolean };
  /** Light one part, or none with -1. */
  light(part: number): void;
  box(part: number): Box3;
  /** The part's box where it is now, pulled apart or not. */
  reach(part: number): Box3;
  size(width: number, height: number): void; cut(axis: 'x' | 'y' | 'z' | '', share: number): void; pick(x: number, y: number): number; draw(): void; dispose(): void;
}
export function text(packed: string): Promise<unknown>;
export function unpack(pack: Pack, progress?: (share: number) => void): Promise<Shapes>;
export function make(canvas: HTMLCanvasElement, shapes: Shapes, pack: Pack, parts: { ex: number[]; at: number[] }, accent: string, ground: string): Stage;
