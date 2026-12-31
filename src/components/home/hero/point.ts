import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import type { Look } from './run';

/** One way to point at a result, whatever a scene draws. A mouse reads what is under it and a click keeps it; a finger keeps it with a
    tap, while a swipe still scrolls the page; arrow keys walk; Escape lets go. `find` turns a place in the box into a result. */
export function usePoint(look: Look, find: (x: number, y: number) => number | null, walk: (way: [number, number]) => number | null, moved?: (at: [number, number] | null) => void) {
  const from = useRef<[number, number]>([0, 0]), rest = useRef(0);
  const spot = (e: PointerEvent): [number, number] => { const b = e.currentTarget.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  const away = () => { clearTimeout(rest.current); look.over(null); moved?.(null); };
  return {
    tabIndex: 0, role: 'group',
    onPointerMove(e: PointerEvent) { if (e.pointerType !== 'mouse') return; const p = spot(e); moved?.(p); look.over(find(...p)); clearTimeout(rest.current); rest.current = window.setTimeout(away, 6000); /* a mouse left lying there does not stop the climb */ },
    onPointerDown(e: PointerEvent) { from.current = spot(e); },
    onPointerUp(e: PointerEvent) { const p = spot(e); if (e.button || Math.hypot(p[0] - from.current[0], p[1] - from.current[1]) > 10) return; const i = find(...p); look.pin(i === look.pinned ? null : i); if (e.pointerType !== 'mouse') look.over(null); },
    onPointerLeave: away, onPointerCancel: away,
    onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') { look.pin(null); return; }
      const way = ({ ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] } as Record<string, [number, number]>)[e.key]; if (!way) return;
      e.preventDefault(); const i = walk(way); if (i !== null) look.pin(i);
    },
  };
}

/** The closest of `count` places to go in a direction: near first, and not far off the line. `at` gives null for a place that is empty. */
export function onward(count: number, at: (i: number) => [number, number] | null, from: [number, number], [wx, wy]: [number, number], skip: number) {
  let next: number | null = null, least = 1e9;
  for (let i = 0; i < count; i++) { if (i === skip) continue; const p = at(i); if (!p) continue; const dx = p[0] - from[0], dy = p[1] - from[1], d = Math.hypot(dx, dy) + Math.abs(dx * wy + dy * wx) * 2; if (dx * wx + dy * wy > .5 && d < least) { least = d; next = i; } }
  return next;
}
