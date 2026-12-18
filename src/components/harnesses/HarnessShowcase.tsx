import { useEffect, useRef, useState } from 'react';
import ReplayTerminal from './ReplayTerminal';
import TextReplay from './TextReplay';
import { useLoop } from './loop';
import { recordedOn, VIEW_ROWS, type Harness } from '../../data/harnesses';

// Home section 2: every agent on one rail, and one terminal that plays the chosen agent's recording.
//
// The recording plays by itself while it is on screen and starts again after its last frame; there is no play, pause or
// replay button and no clip length (useLoop). The server draws the frame the recording ends on, so first paint, a
// screenshot and reduced motion all show what the agent did. Choosing a logo plays that agent from its start.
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
  const harness = harnesses.find((h) => h.id === id) ?? harnesses[0];
  const recording = harness.recording;
  const end = recording.endMs;
  const wide = useMedia(WIDE);
  const stage = useRef<HTMLDivElement>(null);
  const { t, stopped, toggle, restart } = useLoop(stage, { startMs: recording.startMs, endMs: end, speed: recording.speed ?? 1 });

  const pick = (next: Harness) => {
    setId(next.id);
    restart(next.recording.startMs, next.recording.endMs);
  };

  const title = `${harness.name} working in a Tangle sandbox, recorded ${recordedOn(recording.date)}`;

  const choice = (h: Harness) => (
    <button key={h.id} type="button" className="hs-logo" aria-pressed={h.id === harness.id} onClick={() => pick(h)}>
      <img src={h.logo} alt="" width="28" height="28" loading="lazy" />
      {h.name}
    </button>
  );

  return (
    <div className="hs">
      <div className="hs-tabs" role="group" aria-label="Coding agent">{harnesses.map(choice)}</div>
      <div className="hs-stage" ref={stage}>
        <div className="hs-bar">
          <button type="button" className="hs-hold" aria-pressed={stopped} onClick={toggle}>Pause the recording</button>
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
        {recording.run && (
          <p className="hs-proof">
            <a className="mk-btn mk-ghost" href={recording.run} data-cta="agent-run" data-track="agent-run">{watchAll}</a>
          </p>
        )}
      </div>
    </div>
  );
}
