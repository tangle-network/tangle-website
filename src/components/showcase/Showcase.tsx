import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import ReplayTerminal from './ReplayTerminal';
import TextReplay from './TextReplay';
import { chapterAt, runAt, stamp, type ShowcaseRun } from '../../data/showcase';

// The home page's agent showcase (home section 2). One recorded run per tab, each in chapters.
//
//   pinned  desktop, 1160 px and up: one frame stays on screen while the page scrolls past it, and scroll drives the replay.
//           Every chapter gets one screen of scroll, with no snapping. The rail jumps to a chapter. Tabs swap the run in the
//           same frame and leave the scroll position alone.
//   still   the same frame without the pin, for reduced motion: the final frame, a Play button, and the rail as a scrubber.
//   cards   narrower than 1160 px (phones included): one card per recorded run, no tabs. A card plays only while it is on
//           screen, and with reduced motion it shows its final frame and a Play button.
//
// The terminal keeps 14 px text in pinned and still, shrinking only when the viewport is too short to hold the whole frame
// (never below 12 px). A phone cannot fit 120 columns at a readable size, so a card shows what is on the agent's screen as
// text in a narrow column (TextReplay), 13 px.

type Mode = 'pinned' | 'still' | 'cards';

const WIDE = '(min-width: 1160px)';
/** The smallest the desktop terminal's text may get when the viewport is short, as a share of its 14 px. */
const MIN_SCALE = 12 / 14;
const STILL = '(prefers-reduced-motion: reduce)';
/** How long a looping card rests on its last frame, in ms. */
const HOLD = 3000;

const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));

function useMode() {
  // The server draws the pinned frame; the browser then reads its own width and motion setting.
  const [state, setState] = useState<{ mode: Mode; reduced: boolean }>({ mode: 'pinned', reduced: false });
  useEffect(() => {
    const wide = window.matchMedia(WIDE);
    const still = window.matchMedia(STILL);
    const read = () => setState({ mode: !wide.matches ? 'cards' : still.matches ? 'still' : 'pinned', reduced: still.matches });
    read();
    wide.addEventListener('change', read);
    still.addEventListener('change', read);
    return () => { wide.removeEventListener('change', read); still.removeEventListener('change', read); };
  }, []);
  return state;
}

/** A clock over a recording: play from where it is, pause, seek. A looping clock rests on the last frame, then restarts from `startMs`. */
function usePlayback(startMs: number, endMs: number, loop: boolean) {
  const [t, setT] = useState(endMs); // the server, and reduced motion, draw the final frame
  const [playing, setPlaying] = useState(false);
  const at = useRef(endMs);
  const seek = useCallback((ms: number) => { at.current = ms; setT(ms); }, []);
  const play = useCallback(() => {
    if (at.current >= endMs) seek(startMs);
    setPlaying(true);
  }, [startMs, endMs, seek]);
  const pause = useCallback(() => setPlaying(false), []);
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      at.current += now - last;
      last = now;
      if (at.current >= (loop ? endMs + HOLD : endMs)) {
        if (!loop) {
          at.current = endMs;
          setT(endMs);
          setPlaying(false);
          return;
        }
        at.current = startMs;
      }
      setT(at.current);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, startMs, endMs, loop]);
  return { t: Math.min(t, endMs), playing, play, pause, seek };
}

function Proof({ run }: { run: ShowcaseRun }) {
  const { proof } = run;
  // No run record is linked: none of this run's records is served publicly.
  return (
    <p className="sc-proof">
      <b className="sc-ours">Our run</b>
      <span>sandbox <code>{proof.sandboxId}</code></span>
      <span>{proof.date}</span>
      <span>{proof.agentVersion}</span>
      {proof.cliVersion && <span>Tangle CLI {proof.cliVersion}</span>}
    </p>
  );
}

function Logo({ run }: { run: ShowcaseRun }) {
  return run.logo ? <img src={run.logo} alt="" width="20" height="20" /> : null;
}

function Tabs({ runs, runId, onPick }: { runs: ShowcaseRun[]; runId: string; onPick: (id: string) => void }) {
  const keys = (event: KeyboardEvent<HTMLDivElement>) => {
    const at = runs.findIndex((run) => run.id === runId);
    const next = event.key === 'ArrowRight' ? at + 1 : event.key === 'ArrowLeft' ? at - 1 : event.key === 'Home' ? 0 : event.key === 'End' ? runs.length - 1 : null;
    if (next === null) return;
    event.preventDefault();
    const run = runs[(next + runs.length) % runs.length];
    onPick(run.id);
    event.currentTarget.querySelector<HTMLElement>(`[data-run="${run.id}"]`)?.focus();
  };
  return (
    <div className="sc-tabs" role="tablist" aria-label="Agent" onKeyDown={keys}>
      {runs.map((run) => (
        <button key={run.id} type="button" role="tab" id={`sc-tab-${run.id}`} data-run={run.id} aria-selected={run.id === runId} aria-controls="sc-panel"
          tabIndex={run.id === runId ? 0 : -1} onClick={() => onPick(run.id)}>
          <Logo run={run} />
          {run.name}
        </button>
      ))}
    </div>
  );
}

/** The chapter list: each button names a real time in the recording and moves there. */
function Rail({ run, index, progress, onGo }: { run: ShowcaseRun; index: number; progress: number; onGo: (index: number) => void }) {
  return (
    <nav className="sc-rail" aria-label={`${run.name} chapters`} style={{ '--k': run.chapters.length, '--p': progress } as CSSProperties}>
      <div className="sc-progress" aria-hidden="true"><i /></div>
      <ol>
        {run.chapters.map((chapter, i) => (
          <li key={chapter.atMs}>
            <button type="button" aria-current={i === index ? 'step' : undefined} onClick={() => onGo(i)}>
              <time>{stamp(chapter.atMs)}</time>
              <span>{chapter.title}</span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}

function Caption({ run, index }: { run: ShowcaseRun; index: number }) {
  const chapter = run.chapters[index];
  return (
    <p className="sc-cap" aria-live="off">
      <strong>{chapter.title}</strong>
      <span>{chapter.note}</span>
    </p>
  );
}

function Pinned({ runs, runId, onPick }: { runs: ShowcaseRun[]; runId: string; onPick: (id: string) => void }) {
  const run = runs.find((item) => item.id === runId) ?? runs[0];
  const track = useRef<HTMLDivElement>(null);
  const stick = useRef<HTMLDivElement>(null);
  const [p, setP] = useState(0);
  const chapters = useMemo(() => Math.max(1, ...runs.map((item) => item.chapters.length)), [runs]);

  // Scroll position inside the track, 0 at the moment the frame pins and 1 after its last screen.
  useEffect(() => {
    const el = track.current;
    const pin = stick.current;
    if (!el || !pin) return;
    let frame = 0;
    const read = () => {
      frame = 0;
      const span = el.offsetHeight - pin.offsetHeight;
      const top = parseFloat(getComputedStyle(pin).top) || 0;
      setP(span > 0 ? clamp((top - el.getBoundingClientRect().top) / span) : 0);
    };
    const queue = () => { if (!frame) frame = requestAnimationFrame(read); };
    read();
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    return () => { window.removeEventListener('scroll', queue); window.removeEventListener('resize', queue); if (frame) cancelAnimationFrame(frame); };
  }, []);

  const { index, ms } = runAt(run, p);

  // Scrolls to the start of a chapter. The page never snaps by itself; this only runs when a chapter is clicked.
  const go = useCallback((i: number) => {
    const el = track.current;
    const pin = stick.current;
    if (!el || !pin) return;
    const span = el.offsetHeight - pin.offsetHeight;
    const top = parseFloat(getComputedStyle(pin).top) || 0;
    const start = window.scrollY + el.getBoundingClientRect().top - top;
    window.scrollTo({ top: start + span * (i + 0.01) / run.chapters.length, behavior: 'smooth' });
  }, [run]);

  return (
    <div className="sc-track" ref={track} style={{ '--n': chapters } as CSSProperties}>
      <div className="sc-stick" ref={stick}>
        <div className="sc-frame">
          <div className="sc-bar"><Tabs runs={runs} runId={run.id} onPick={onPick} /></div>
          <div className="sc-body" role="tabpanel" id="sc-panel" aria-labelledby={`sc-tab-${run.id}`}>
            <ReplayTerminal key={run.id} src={run.cast} positionMs={ms} fitHeight minScale={MIN_SCALE}
              title={`${run.name} terminal, recorded in ${run.proof.sandboxId}`} />
          </div>
          <Caption run={run} index={index} />
          <Rail run={run} index={index} progress={p} onGo={go} />
          <Proof run={run} />
        </div>
      </div>
    </div>
  );
}

function Still({ runs, runId, onPick }: { runs: ShowcaseRun[]; runId: string; onPick: (id: string) => void }) {
  const run = runs.find((item) => item.id === runId) ?? runs[0];
  return (
    <div className="sc-still">
      <StillFrame key={run.id} runs={runs} run={run} onPick={onPick} />
    </div>
  );
}

function StillFrame({ runs, run, onPick }: { runs: ShowcaseRun[]; run: ShowcaseRun; onPick: (id: string) => void }) {
  const clock = usePlayback(run.chapters[0].atMs, run.endMs, false);
  const index = chapterAt(run, clock.t);
  return (
    <div className="sc-frame">
      <div className="sc-bar">
        <Tabs runs={runs} runId={run.id} onPick={onPick} />
        <button type="button" className="sc-play" onClick={clock.playing ? clock.pause : clock.play}>
          {clock.playing ? 'Pause' : clock.t >= run.endMs ? 'Play' : 'Resume'}
        </button>
      </div>
      <div className="sc-body" role="tabpanel" id="sc-panel" aria-labelledby={`sc-tab-${run.id}`}>
        <ReplayTerminal src={run.cast} positionMs={clock.t} fitHeight minScale={MIN_SCALE} title={`${run.name} terminal, recorded in ${run.proof.sandboxId}`} />
      </div>
      <Caption run={run} index={index} />
      <Rail run={run} index={index} progress={clamp((clock.t - run.chapters[0].atMs) / (run.endMs - run.chapters[0].atMs))} onGo={(i) => { clock.pause(); clock.seek(run.chapters[i].atMs); }} />
      <Proof run={run} />
    </div>
  );
}

function Card({ run, reduced }: { run: ShowcaseRun; reduced: boolean }) {
  // With reduced motion a card plays once when asked, not in a loop.
  const clock = usePlayback(run.chapters[0].atMs, run.endMs, !reduced);
  const card = useRef<HTMLElement>(null);
  const started = useRef(false);
  const { play, pause, seek } = clock;

  // A card plays only while it is on screen. The first time it shows it starts from 0:00; leaving pauses it where it is.
  useEffect(() => {
    const el = card.current;
    if (!el || reduced) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) { pause(); return; }
      if (!started.current) { started.current = true; seek(run.chapters[0].atMs); }
      play();
    }, { threshold: 0.4 });
    observer.observe(el);
    return () => observer.disconnect();
  }, [reduced, run, play, pause, seek]);

  const index = chapterAt(run, clock.t);
  const chapter = run.chapters[index];
  return (
    <article className="sc-frame sc-card" ref={card} aria-label={`${run.name}, recorded run`}>
      <header className="sc-card-head">
        <Logo run={run} />
        <h3>{run.name}</h3>
        <button type="button" className="sc-play" onClick={clock.playing ? clock.pause : clock.play} aria-label={`${clock.playing ? 'Pause' : 'Play'} the ${run.name} recording`}>
          {clock.playing ? 'Pause' : 'Play'}
        </button>
      </header>
      <div className="sc-body">
        <TextReplay src={run.cast} positionMs={clock.t} title={`${run.name} terminal, recorded in ${run.proof.sandboxId}`} />
      </div>
      <p className="sc-cap" aria-live="off">
        <time>{stamp(chapter.atMs)}</time>
        <strong>{chapter.title}</strong>
        <span>{chapter.note}</span>
      </p>
      <Proof run={run} />
    </article>
  );
}

export default function Showcase({ runs }: { runs: ShowcaseRun[] }) {
  const { mode, reduced } = useMode();
  const [runId, setRunId] = useState(runs[0].id);
  return (
    <div className="sc" data-mode={mode}>
      {mode === 'pinned' && <Pinned runs={runs} runId={runId} onPick={setRunId} />}
      {mode === 'still' && <Still runs={runs} runId={runId} onPick={setRunId} />}
      {mode === 'cards' && (
        <div className="sc-cards">
          {runs.map((run) => <Card key={run.id} run={run} reduced={reduced} />)}
        </div>
      )}
    </div>
  );
}
