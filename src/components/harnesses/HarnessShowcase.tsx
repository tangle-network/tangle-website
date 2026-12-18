import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@tangle-network/ui/primitives';
import ReplayTerminal from './ReplayTerminal';
import TextReplay from './TextReplay';
import { recordedOn, runTime, VIEW_ROWS, type Harness } from '../../data/harnesses';

// Home section 2: choose an agent, replay its recording or start setup.
//
// Nothing plays by itself. The terminal opens on the first agent's result, the frame its recording ends on and holds, so
// the page, the first paint and a screenshot all show what the agent did. Choosing a logo, or pressing Replay, plays that
// recording once from its start, at its own pace (or the speed the proof line states), and it rests on the result again.
// Nothing here reads the wheel or the touch: the page scrolls the same over the terminal as anywhere else.
//
// The terminal is 120 columns wide, which only reads at 14 px in a wide column. Under 1000 px the same recording plays
// into an xterm that never renders and its screen is shown as text at 13 px (TextReplay).

const WIDE = '(min-width: 1000px)';
/** `watchAll` names the button to the page of the run the recordings came from, e.g. "Watch all five". */
type Props = { harnesses: Harness[]; initial: string; watchAll: string };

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

export default function HarnessShowcase({ harnesses, initial, watchAll }: Props) {
  const [id, setId] = useState(initial);
  const [expanded, setExpanded] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const featured = harnesses.filter((h) => h.id === initial || h.id === 'codex');
  const others = harnesses.filter((h) => !featured.includes(h));
  const harness = harnesses.find((h) => h.id === id) ?? harnesses[0];
  const recording = harness.recording;
  const end = recording.endMs;
  const wide = useMedia(WIDE);

  // The clock. `t` is the recording time drawn. It rests on the result: first paint, server render and the end of a replay.
  const [t, setT] = useState(recording.endMs);
  const [playing, setPlaying] = useState(false);
  const at = useRef(t);

  const start = useCallback((from: Harness['recording']) => {
    at.current = from.startMs;
    setT(from.startMs);
    setPlaying(true);
  }, []);

  useEffect(() => {
    if (!playing) return;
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

  const togglePlayback = () => {
    if (at.current >= end) start(recording);
    else setPlaying((active) => !active);
  };

  // A logo plays its agent from the start; the one already chosen plays again.
  const pick = (next: Harness) => {
    if (expanded && !featured.includes(next)) toggle.current?.focus();
    setExpanded(false);
    setId(next.id);
    start(next.recording);
  };

  const title = `${harness.name} working in a Tangle sandbox, recorded ${recordedOn(recording.date)}`;

  const duration = `Clip · ${runTime(recording)}${recording.note ? ' · ' + recording.note : ''}`;
  const choice = (h: Harness) => (
    <button key={h.id} type="button" className="hs-logo" aria-pressed={h.id === harness.id} onClick={() => pick(h)}>
      <img src={h.logo} alt="" width="28" height="28" loading="lazy" />
      {h.name}
    </button>
  );

  return (
    <div className="hs">
      <div className="hs-picker" role="group" aria-label="Coding agent">
        <div className="hs-tabs">
          {featured.map(choice)}
          <button type="button" ref={toggle} className="hs-more" aria-label="More agents" aria-expanded={expanded}
            aria-controls="hs-options" onClick={() => setExpanded(!expanded)}>
            More <span aria-hidden="true" />
          </button>
        </div>
        <div className="hs-options" id="hs-options" hidden={!expanded}>{others.map(choice)}</div>
      </div>
      <div className="hs-stage">
        <div className="hs-bar">
          <Button type="button" variant="ghost" className="hs-play" onClick={togglePlayback} data-playing={playing}>
            {playing ? 'Pause' : t < end ? 'Resume' : 'Replay'}
          </Button>
          <span className="hs-duration">{duration}</span>
          <a className="btn" href={harness.launchHref ?? '/agent/'} data-track="agent-setup" data-cta="agent-setup">
            {harness.launchHref ? `Set up ${harness.name}` : 'Try Tangle Sandbox'} <span aria-hidden="true">→</span>
          </a>
        </div>
        {/* Each cast has its own terminal and write cursor. A cursor from a longer run may be past this one's last frame. */}
        {wide === null ? <div className="hs-screen" />
          : wide ? (
            <div className="hs-screen">
              <ReplayTerminal key={recording.cast} src={recording.cast} positionMs={t} title={title}
                fontSize={14} maxGapMs={recording.maxGapMs} top={recording.top} rows={VIEW_ROWS} />
            </div>
          ) : (
            <div className="hs-screen hs-screen-text">
              <TextReplay key={recording.cast} src={recording.cast} positionMs={t} ended={t >= end} title={title}
                maxGapMs={recording.maxGapMs} top={recording.top} rows={VIEW_ROWS} />
            </div>
          )}
        <p className="hs-proof">
          <span className="hs-mobile-time">{duration}</span>
          {recording.run && (
            <a className="mk-btn mk-ghost" href={recording.run} data-cta="agent-run" data-track="agent-run">{watchAll}</a>
          )}
        </p>
      </div>
    </div>
  );
}
