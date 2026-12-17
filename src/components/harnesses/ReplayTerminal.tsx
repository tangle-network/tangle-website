import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Terminal } from '@xterm/xterm';
import { dueAt, loadCast, type Cast } from './cast';

// A recorded terminal drawn at a time the caller chooses. The harness section drives it from a clock, and
// this component has no transport of its own.
//
// Why not @tangle-network/ui/marketing's TerminalReplay (which AgentGrid uses): it draws at a fixed 13 px and only ever
// scales down, and the harness terminal's rule is text never below 14 px at desktop. Brand needs a `fontSize` prop; once it has
// one this file can go. It keeps TerminalReplay's DOM and class names (`mk mk-term`, `mk-term-screen`, `mk-term-host`) so
// the xterm layout rules in @tangle-network/ui/styles/marketing.css apply unchanged.

export type ReplayTerminalProps = {
  /** URL of an asciinema v2 `.cast` file. */
  src: string;
  /** The recording time to draw, in milliseconds. */
  positionMs: number;
  /** Names the recording for assistive technology. */
  title: string;
  /** Text size in px at scale 1. The terminal only shrinks when its box is too small for the recording. */
  fontSize?: number;
  /** Also fit the box's height, which the caller fixes. The text never shrinks below `minScale` of `fontSize` for it. */
  fitHeight?: boolean;
  minScale?: number;
  /** Shorten any wait in the recording longer than this, in ms. */
  maxGapMs?: number;
  /** The first screen row drawn, and how many rows from it. The rest of the recording's screen is cropped away. */
  top?: number;
  rows?: number;
};

export default function ReplayTerminal({ src, positionMs, title, fontSize = 14, fitHeight = false, minScale = 0, maxGapMs, top = 0, rows }: ReplayTerminalProps) {
  const [cast, setCast] = useState<Cast | null>(null);
  const [term, setTerm] = useState<Terminal | null>(null);
  const [failed, setFailed] = useState(false);
  const [fit, setFit] = useState({ scale: 1, height: 0, x: 0, y: 0 });
  const box = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const written = useRef(0);

  useEffect(() => {
    let live = true;
    setFailed(false);
    loadCast(src, maxGapMs).then((loaded) => { if (live) setCast(loaded); }, () => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [src, maxGapMs]);

  useEffect(() => {
    const element = host.current;
    if (!cast || !element) return;
    let live = true;
    let made: Terminal | undefined;
    Promise.all([import('@xterm/xterm'), document.fonts?.ready]).then(([{ Terminal }]) => {
      if (!live) return;
      const style = getComputedStyle(element);
      made = new Terminal({
        cols: cast.cols, rows: cast.rows, fontSize, lineHeight: 1, fontFamily: style.fontFamily, scrollback: 0,
        disableStdin: true, cursorBlink: false, allowTransparency: true,
        theme: { background: 'rgba(0, 0, 0, 0)', foreground: style.color, cursor: style.color },
      });
      made.open(element);
      written.current = 0;
      setTerm(made);
    }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; made?.dispose(); setTerm(null); };
  }, [cast, fontSize]);

  // The recording keeps its columns and rows. A box too narrow, or (with fitHeight) too short, draws it smaller, centred.
  // `top` and `rows` crop the screen to the rows worth showing: the box is that tall and the screen is shifted up behind it.
  useLayoutEffect(() => {
    const outer = box.current;
    const drawn = host.current?.querySelector<HTMLElement>('.xterm-screen');
    if (!term || !outer || !drawn) return;
    const measure = () => {
      if (!drawn.offsetWidth || !drawn.offsetHeight) return;
      const byHeight = fitHeight && outer.clientHeight ? outer.clientHeight / drawn.offsetHeight : Infinity;
      const scale = Math.max(minScale, Math.min(1, outer.clientWidth / drawn.offsetWidth, byHeight));
      const cell = drawn.offsetHeight / term.rows;
      const shown = Math.min(rows ?? term.rows, term.rows - top);
      const next = {
        scale,
        height: fitHeight ? 0 : shown * cell * scale,
        x: Math.max(0, (outer.clientWidth - drawn.offsetWidth * scale) / 2),
        y: -top * cell * scale,
      };
      setFit((previous) => (previous.scale === next.scale && previous.height === next.height && previous.x === next.x && previous.y === next.y ? previous : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(outer);
    observer.observe(drawn);
    return () => observer.disconnect();
  }, [term, fitHeight, minScale, top, rows]);

  // Playing forward writes the frames due since the last draw; going back redraws from the first frame to the target.
  useEffect(() => {
    if (!term || !cast) return;
    const { out } = cast;
    const due = dueAt(out, written.current, positionMs);
    if (due < written.current) {
      term.reset();
      written.current = 0;
    }
    if (due > written.current) term.write(out.slice(written.current, due).map((event) => event.text).join(''));
    written.current = due;
  }, [term, cast, positionMs]);

  return (
    <div className="mk mk-term hs-term" role="img" aria-label={title} data-state={failed ? 'failed' : term ? 'ready' : 'loading'} data-position-ms={Math.round(positionMs)}>
      <div className="mk-term-screen" ref={box} style={fitHeight ? undefined : { height: fit.height || undefined }}>
        {failed ? <p className="mk-term-note" role="status">The recording could not load.</p>
          : !term && <p className="mk-term-note" role="status">Loading the recording</p>}
        <div ref={host} className="mk-term-host" style={{ transform: `translate(${fit.x}px, ${fit.y}px) scale(${fit.scale})` }} aria-hidden="true" />
      </div>
    </div>
  );
}
