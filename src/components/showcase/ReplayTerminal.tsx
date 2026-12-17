import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Terminal } from '@xterm/xterm';

// A recorded terminal drawn at a time the caller chooses. The showcase drives it from scroll, from a clock or from a
// chapter button, so this component has no transport of its own.
//
// Why not @tangle-network/ui/marketing's TerminalReplay (which AgentGrid uses): it draws at a fixed 13 px and only ever
// scales down, and the showcase's rule is text never below 14 px at desktop. Brand needs a `fontSize` prop; once it has
// one this file can go. It keeps TerminalReplay's DOM and class names (`mk mk-term`, `mk-term-screen`, `mk-term-host`) so
// the xterm layout rules in @tangle-network/ui/styles/marketing.css apply unchanged.

type Cast = { cols: number; rows: number; out: { atMs: number; text: string }[] };

const casts = new Map<string, Promise<Cast>>();

/** An asciinema v2 file: a JSON header line, then `[seconds, code, data]` lines. Only the output events are kept. */
function loadCast(src: string): Promise<Cast> {
  let hit = casts.get(src);
  if (!hit) {
    hit = fetch(src).then(async (response) => {
      if (!response.ok) throw new Error(`${src} returned ${response.status}`);
      const [head, ...lines] = (await response.text()).split('\n').filter((line) => line.trim());
      const header = JSON.parse(head ?? '{}');
      const out: Cast['out'] = [];
      for (const line of lines) {
        const [at, kind, data] = JSON.parse(line);
        if (kind === 'o') out.push({ atMs: at * 1000, text: String(data) });
      }
      return { cols: header.width ?? 80, rows: header.height ?? 24, out };
    });
    hit.catch(() => casts.delete(src));
    casts.set(src, hit);
  }
  return hit;
}

export type ReplayTerminalProps = {
  /** URL of an asciinema v2 `.cast` file. */
  src: string;
  /** The recording time to draw, in milliseconds. */
  positionMs: number;
  /** Names the recording for assistive technology. */
  title: string;
  /** Text size in px at scale 1. The terminal only shrinks when its box is narrower than the recording needs. */
  fontSize?: number;
};

export default function ReplayTerminal({ src, positionMs, title, fontSize = 14 }: ReplayTerminalProps) {
  const [cast, setCast] = useState<Cast | null>(null);
  const [term, setTerm] = useState<Terminal | null>(null);
  const [failed, setFailed] = useState(false);
  const [fit, setFit] = useState({ scale: 1, height: 0 });
  const box = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const written = useRef(0);

  useEffect(() => {
    let live = true;
    setFailed(false);
    loadCast(src).then((loaded) => { if (live) setCast(loaded); }, () => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [src]);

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

  // The recording keeps its columns. A box narrower than the terminal draws it smaller, never wider than the box.
  useLayoutEffect(() => {
    const outer = box.current;
    const drawn = host.current?.querySelector<HTMLElement>('.xterm-screen');
    if (!term || !outer || !drawn) return;
    const measure = () => {
      if (!drawn.offsetWidth) return;
      const scale = Math.min(1, outer.clientWidth / drawn.offsetWidth);
      setFit((previous) => (previous.scale === scale && previous.height === drawn.offsetHeight * scale ? previous : { scale, height: drawn.offsetHeight * scale }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(outer);
    observer.observe(drawn);
    return () => observer.disconnect();
  }, [term]);

  // Playing forward writes the frames due since the last draw; going back redraws from the first frame to the target.
  useEffect(() => {
    if (!term || !cast) return;
    const { out } = cast;
    let due = written.current;
    while (due < out.length && out[due].atMs <= positionMs) due++;
    while (due > 0 && out[due - 1].atMs > positionMs) due--;
    if (due < written.current) {
      term.reset();
      written.current = 0;
    }
    if (due > written.current) term.write(out.slice(written.current, due).map((event) => event.text).join(''));
    written.current = due;
  }, [term, cast, positionMs]);

  return (
    <div className="mk mk-term sc-term" role="img" aria-label={title} data-state={failed ? 'failed' : term ? 'ready' : 'loading'} data-position-ms={Math.round(positionMs)}>
      <div className="mk-term-screen" ref={box} style={{ height: fit.height || undefined }}>
        {failed ? <p className="mk-term-note" role="status">The recording could not load.</p>
          : !term && <p className="mk-term-note" role="status">Loading the recording</p>}
        <div ref={host} className="mk-term-host" style={{ transform: `scale(${fit.scale})` }} aria-hidden="true" />
      </div>
    </div>
  );
}
