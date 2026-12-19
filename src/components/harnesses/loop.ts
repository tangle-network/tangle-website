import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';

// The one clock for a recording on this site. It starts when the recording comes on screen, holds the last frame, then
// starts again, for as long as it is on screen. Nothing asks the visitor to press play (AGENTS.md, "How pages are built").
// It stops off screen, in a hidden tab, and under reduced motion, where the finished frame stays as drawn by the server.

type Loop = {
  startMs: number;
  endMs: number;
  speed?: number;
  /** How long the last frame holds before the recording starts again. */
  holdMs?: number;
  /** Least time between redraws, for a wall of several terminals. 0 redraws on every frame. */
  tickMs?: number;
  /** Nothing on screen reads this clock just now (another player has the stage), so it does not tick. */
  idle?: boolean;
};

export function useLoop(target: RefObject<Element | null>, { startMs, endMs, speed = 1, holdMs = 2000, tickMs = 0, idle = false }: Loop) {
  const [t, setT] = useState(endMs);
  const [onScreen, setOnScreen] = useState(false);
  const [stopped, setStopped] = useState(false);
  const at = useRef(endMs);
  const fresh = useRef(true);
  const stillRef = useRef(false);

  useEffect(() => {
    const el = target.current;
    if (!el) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    let seen = false;
    const read = () => { stillRef.current = still.matches; setOnScreen(seen && !document.hidden && !still.matches); };
    read();
    // The middle of the viewport, so a wall taller than the screen still counts as seen.
    const observer = new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; read(); }, { rootMargin: '-20% 0px' });
    observer.observe(el);
    document.addEventListener('visibilitychange', read);
    still.addEventListener('change', read);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', read);
      still.removeEventListener('change', read);
    };
  }, [target]);

  const playing = onScreen && !stopped && !idle;
  useEffect(() => {
    if (!playing) return;
    if (fresh.current) { fresh.current = false; at.current = startMs; setT(startMs); }
    let frame = 0, last = performance.now(), drawn = last, rest = 0;
    const tick = (now: number) => {
      const passed = now - last;
      last = now;
      if (at.current >= endMs) {
        rest += passed;
        if (rest >= holdMs) { rest = 0; at.current = startMs; drawn = now; setT(startMs); }
      } else {
        at.current = Math.min(endMs, at.current + passed * speed);
        if (at.current >= endMs || now - drawn >= tickMs) { drawn = now; setT(at.current); }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, startMs, endMs, speed, holdMs, tickMs]);

  /** Start another recording from `from`. Under reduced motion it shows that recording's finished frame, `end`. */
  const restart = useCallback((from: number, end: number) => {
    const to = stillRef.current ? end : from;
    fresh.current = false;
    at.current = to;
    setT(to);
    setStopped(false);
  }, []);
  /** For the keyboard and screen readers only: the page shows no control. */
  const toggle = useCallback(() => setStopped((value) => !value), []);

  return { t, playing, stopped, toggle, restart };
}
