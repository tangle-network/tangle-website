import { useCallback, useEffect, useRef, useState } from 'react';
import ReplayTerminal from './ReplayTerminal';
import TextReplay from './TextReplay';
import { loadCast } from './cast';
import { recordedOn, type Harness, type Recording } from '../../data/harnesses';

// Home section 2: every harness as a logo, and one terminal under them.
//
// Choosing a logo plays that agent's recording in the terminal. The first recording starts by itself when the terminal
// scrolls into view, and nothing here reads the wheel or the touch: the page scrolls the same over the terminal as
// anywhere else. The recording plays once, at its own pace (or the speed the proof line states), and rests on its last
// frame. Reduced motion draws the last frame and waits for Play.
//
// The terminal is 120 columns wide, which only reads at 14 px in a wide column. Under 1000 px the same recording plays
// into an xterm that never renders and its screen is shown as text at 13 px (TextReplay).

const WIDE = '(min-width: 1000px)';
const STILL = '(prefers-reduced-motion: reduce)';
/** How long past the last output a headless recording holds, in ms. */
const HOLD = 1500;

type Props = { harnesses: Harness[]; initial: string };

function useMedia(query: string) {
  const [matches, setMatches] = useState<boolean | null>(null);
  useEffect(() => {
    const list = window.matchMedia(query);
    const read = () => setMatches(list.matches);
    read();
    list.addEventListener('change', read);
    return () => list.removeEventListener('change', read);
  }, [query]);
  return matches;
}

/** The end of a recording's window in ms: known at once for most, read from the cast for a headless one. */
function useEnd(recording: Recording | undefined) {
  const [read, setRead] = useState<{ cast: string; end: number } | null>(null);
  useEffect(() => {
    if (!recording || recording.endMs !== undefined) return;
    let live = true;
    loadCast(recording.cast, recording.maxGapMs).then((cast) => {
      if (live) setRead({ cast: recording.cast, end: (cast.out.at(-1)?.atMs ?? 0) + HOLD });
    }, () => {});
    return () => { live = false; };
  }, [recording]);
  if (!recording) return null;
  return recording.endMs ?? (read?.cast === recording.cast ? read.end : null);
}

export default function HarnessShowcase({ harnesses, initial }: Props) {
  const [id, setId] = useState(initial);
  const harness = harnesses.find((h) => h.id === id) ?? harnesses[0];
  const recording = harness.recording;
  const end = useEnd(recording);
  const wide = useMedia(WIDE);
  const reduced = useMedia(STILL);

  // The clock. `t` is the recording time drawn; the server and reduced motion draw the final frame.
  const [t, setT] = useState(recording?.endMs ?? 0);
  const [playing, setPlaying] = useState(false);
  const at = useRef(t);
  const visible = useRef(false);
  const started = useRef(false);
  const stage = useRef<HTMLDivElement>(null);

  const start = useCallback(() => {
    if (!recording) return;
    at.current = recording.startMs;
    setT(recording.startMs);
    setPlaying(true);
  }, [recording]);

  // A new choice plays from its start. The first one waits for the terminal to be on screen.
  useEffect(() => {
    setPlaying(false);
    if (!recording) return;
    if (reduced !== false) { if (end !== null) { at.current = end; setT(end); } return; }
    if (end === null) return;
    if (started.current || visible.current) { started.current = true; start(); }
  }, [id, recording, end, reduced, start]);

  useEffect(() => {
    const element = stage.current;
    if (!element || typeof IntersectionObserver === 'undefined') return;
    const watch = new IntersectionObserver(([entry]) => {
      visible.current = entry.isIntersecting;
      if (entry.isIntersecting && !started.current && reduced === false && end !== null && recording) {
        started.current = true;
        start();
      } else if (!entry.isIntersecting) {
        setPlaying(false);
      } else if (started.current && recording && end !== null && at.current < end) {
        setPlaying(true);
      }
    }, { threshold: 0.3 });
    watch.observe(element);
    return () => watch.disconnect();
  }, [reduced, end, recording, start]);

  useEffect(() => {
    if (!playing || !recording || end === null) return;
    const speed = recording.speed ?? 1;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      at.current = Math.min(end, at.current + (now - last) * speed);
      last = now;
      setT(at.current);
      if (at.current >= end) { setPlaying(false); return; }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, recording, end]);

  const pick = (next: string) => {
    if (next !== id) { started.current = true; setId(next); return; }
    if (recording && end !== null && reduced === false) { started.current = true; start(); }
  };

  const title = recording ? `${harness.name} working in a Tangle sandbox, recorded ${recordedOn(recording.date)}` : `${harness.name}: no recording yet`;

  return (
    <div className="hs">
      <div className="hs-grid" role="group" aria-label="Coding agent">
        {harnesses.map((h) => (
          <button key={h.id} type="button" className="hs-logo" aria-pressed={h.id === harness.id} onClick={() => pick(h.id)}>
            <img src={h.logo} alt="" width="40" height="40" loading="lazy" />
            <span>{h.name}</span>
          </button>
        ))}
      </div>
      <div className="hs-stage" ref={stage}>
        {recording ? (
          wide === null ? <div className="hs-screen" />
            : wide ? (
              <div className="hs-screen">
                <ReplayTerminal src={recording.cast} positionMs={t} title={title} fontSize={14} maxGapMs={recording.maxGapMs} />
              </div>
            ) : (
              <div className="hs-screen hs-screen-text">
                <TextReplay src={recording.cast} positionMs={t} title={title} maxGapMs={recording.maxGapMs} />
              </div>
            )
        ) : (
          <div className="hs-screen hs-none"><p role="status">No recording of {harness.name} yet.</p></div>
        )}
        {recording && (
          <p className="hs-proof">
            <span>{harness.name}</span>
            <span><code>{recording.sandboxId}</code></span>
            <span>{recordedOn(recording.date)}</span>
            {recording.note && <span>{recording.note}</span>}
            {reduced && !playing && <button type="button" className="hs-play" onClick={start} disabled={end === null}>Play</button>}
          </p>
        )}
      </div>
    </div>
  );
}
