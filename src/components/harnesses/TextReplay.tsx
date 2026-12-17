import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Terminal } from '@xterm/xterm';
import { dueAt, loadCast, type Cast } from './cast';

// The phone view of a recording. 120 columns cannot be drawn at a readable size in 358 px, so the recording still plays
// into an xterm that never renders (at the recording's own size, so the agent's screen lays out as it was meant to), and
// what is on that screen is shown as text in a narrow column: one line per screen row, long rows wrapped, rules and box
// drawing left out. Colour is dropped; the words are the agent's own.

// A row that is only drawing: borders, rules, block characters, spinners.
const DECORATION = /^[\s\-=_|─━│┃┌┐└┘├┤┬┴┼╭╮╰╯╹▀▄█▌▐▖▗▘▝▛▜▙▟⬝⠁-⣿]*$/;

function screenText(term: Terminal, top: number, rows: number) {
  const buffer = term.buffer.active;
  const lines: string[] = [];
  for (let row = top; row < Math.min(term.rows, top + rows); row++) {
    const text = (buffer.getLine(buffer.viewportY + row)?.translateToString(true) ?? '').replace(/\s+$/, '');
    if (DECORATION.test(text)) { if (lines.at(-1) !== '') lines.push(''); continue; }
    lines.push(text.replace(/^\s{2,}/, (space) => space.slice(0, 2)));
  }
  while (lines.at(-1) === '') lines.pop();
  while (lines[0] === '') lines.shift();
  return lines.join('\n');
}

export type TextReplayProps = {
  src: string;
  positionMs: number;
  /** At rest, show the task and its answer from the top. */
  ended?: boolean;
  title: string;
  /** Shorten any wait in the recording longer than this, in ms. */
  maxGapMs?: number;
  /** The first screen row shown, and how many rows from it: the same crop the wide view draws. */
  top?: number;
  rows?: number;
};

export default function TextReplay({ src, positionMs, ended, title, maxGapMs, top = 0, rows = 32 }: TextReplayProps) {
  const [cast, setCast] = useState<Cast | null>(null);
  const [model, setModel] = useState<Terminal | null>(null);
  const [text, setText] = useState('');
  const [failed, setFailed] = useState(false);
  const written = useRef(0);

  useEffect(() => {
    let live = true;
    loadCast(src, maxGapMs).then((loaded) => { if (live) setCast(loaded); }, () => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [src, maxGapMs]);

  useEffect(() => {
    if (!cast) return;
    let live = true;
    let made: Terminal | undefined;
    import('@xterm/xterm').then(({ Terminal }) => {
      if (!live) return;
      made = new Terminal({ cols: cast.cols, rows: cast.rows, scrollback: 0, disableStdin: true });
      written.current = 0;
      setModel(made);
    }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; made?.dispose(); setModel(null); };
  }, [cast]);

  useEffect(() => {
    if (!model || !cast) return;
    const due = dueAt(cast.out, written.current, positionMs);
    if (due === written.current) return;
    if (due < written.current) {
      model.reset();
      written.current = 0;
    }
    const chunk = cast.out.slice(written.current, due).map((event) => event.text).join('');
    written.current = due;
    if (!chunk) { setText(''); return; }
    model.write(chunk, () => setText(screenText(model, top, rows)));
  }, [model, cast, positionMs, top, rows]);

  // The card is as tall as the words so far and never shrinks again, so it grows with the run instead of jumping.
  const pre = useRef<HTMLPreElement>(null);
  const [floor, setFloor] = useState(0);
  useLayoutEffect(() => {
    const viewport = pre.current?.parentElement;
    if (viewport && ended !== undefined) viewport.scrollTop = ended ? 0 : viewport.scrollHeight;
    const height = pre.current?.offsetHeight ?? 0;
    if (height) setFloor((current) => Math.max(current, Math.min(height, 424)));
  }, [text, ended, floor]);

  return (
    <div
      className="hs-text"
      role="img"
      aria-label={title}
      data-state={failed ? 'failed' : model ? 'ready' : 'loading'}
      style={floor ? { minHeight: floor + 16 } : undefined}
    >
      {failed ? <p role="status">The recording could not load.</p>
        : !model ? <p role="status">Loading the recording</p>
          : <pre ref={pre} aria-hidden="true">{text}</pre>}
    </div>
  );
}
