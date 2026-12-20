import { memo, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import type { Terminal } from '@xterm/xterm';
import { terminalTheme as ink } from '@tangle-network/ui/story';

type Event = { ms: number; text: string };
type Player = { term: Terminal; events: Event[]; next: number };
type Run = { text: string; style: CSSProperties };

// The first sixteen xterm colours come from Brand. The rest of the ANSI palette is a
// 6 × 6 × 6 colour cube and a grey ramp. Preserve each application's own RGB output.
const basic = [ink.black, ink.red, ink.green, ink.yellow, ink.blue, ink.magenta, ink.cyan, ink.white,
  ink.brightBlack, ink.brightRed, ink.brightGreen, ink.brightYellow, ink.brightBlue, ink.brightMagenta, ink.brightCyan, ink.brightWhite];
const channel = (n: number) => n === 0 ? 0 : 55 + 40 * n;
function color(n: number, rgb: boolean) {
  if (rgb) return `rgb(${n >> 16} ${(n >> 8) & 255} ${n & 255})`;
  if (n < 16) return basic[n];
  if (n >= 232) {
    const value = 8 + (n - 232) * 10;
    return `rgb(${value} ${value} ${value})`;
  }
  const i = n - 16;
  return `rgb(${channel(Math.floor(i / 36))} ${channel(Math.floor(i / 6) % 6)} ${channel(i % 6)})`;
}

// Let xterm interpret all cursor motion, colour and edits at the recording's original
// dimensions. A read-only screen can wrap those rows in CSS without measuring glyphs
// or resizing the agent's terminal. Never interpret recording text as markup.
function screen(term: Terminal, footer: number) {
  const buffer = term.buffer.active;
  const cell = buffer.getNullCell();
  let focus = 0;
  const lines = Array.from({ length: term.rows }, (_, row) => {
    const line = buffer.getLine(buffer.viewportY + row)!;
    const text = line.translateToString(true);
    if (row < footer && /[a-zA-Z]{2}/.test(text)) focus = row;
    const runs: Run[] = [];
    let last = '';
    for (let i = 0; i < line.length; i++) {
      line.getCell(i, cell);
      if (cell.getWidth() === 0) continue;
      const key = [cell.getFgColorMode(), cell.getFgColor(), cell.getBgColorMode(), cell.getBgColor(),
        cell.isBold(), cell.isItalic(), cell.isDim(), cell.isUnderline(), cell.isInverse()].join('/');
      if (key !== last) {
        const fg = cell.isFgDefault() ? undefined : color(cell.getFgColor(), cell.isFgRGB());
        const bg = cell.isBgDefault() ? undefined : color(cell.getBgColor(), cell.isBgRGB());
        runs.push({ text: '', style: {
          color: cell.isInverse() ? bg ?? ink.background : fg,
          backgroundColor: cell.isInverse() ? fg ?? ink.foreground : bg,
          fontWeight: cell.isBold() ? 650 : undefined, fontStyle: cell.isItalic() ? 'italic' : undefined,
          opacity: cell.isDim() ? .78 : undefined, textDecoration: cell.isUnderline() ? 'underline' : undefined,
        } });
        last = key;
      }
      runs[runs.length - 1].text += cell.getChars() || ' ';
    }
    while (runs.length && !runs.at(-1)!.text.trimEnd()) runs.pop();
    if (runs.length) runs.at(-1)!.text = runs.at(-1)!.text.trimEnd();
    return runs;
  });
  return { lines, focus };
}

async function recording(src: string) {
  const response = await fetch(src);
  if (!response.ok) throw new Error('Recording unavailable');
  const [header, ...body] = (await response.text()).trim().split('\n');
  const { width, height } = JSON.parse(header);
  const events: Event[] = [];
  for (const row of body) {
    const [seconds, type, text] = JSON.parse(row);
    if (type === 'o') events.push({ ms: Math.round(seconds * 1000), text });
  }
  return { width, height, events };
}

// The dock and the full terminal show the same take. Fetch and parse it once, but
// keep independent xterm buffers so scrolling into the other view never seeks this one.
const recordings = new Map<string, ReturnType<typeof recording>>();
function load(src: string) {
  const known = recordings.get(src);
  if (known) return known;
  const pending = recording(src);
  recordings.set(src, pending);
  pending.catch(() => recordings.delete(src));
  return pending;
}

type Props = { src: string; title: string; positionMs: number; footer: number };
export const Cast = memo(function Cast({ src, title, positionMs, footer }: Props) {
  const [player, setPlayer] = useState<Player>();
  const [frame, setFrame] = useState<ReturnType<typeof screen>>();
  const [failed, setFailed] = useState(false);
  const viewport = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    let term: Terminal | undefined;
    Promise.all([import('@xterm/xterm'), load(src)]).then(([{ Terminal }, { events, width, height }]) => {
      if (!live) return;
      term = new Terminal({ cols: width, rows: height, scrollback: 0, allowProposedApi: true });
      setPlayer({ term, events, next: 0 });
    }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; term?.dispose(); };
  }, [src]);

  useEffect(() => {
    if (!player) return;
    const { term, events } = player;
    if (player.next && positionMs < events[player.next - 1].ms) {
      term.reset();
      player.next = 0;
    }
    const start = player.next;
    while (events[player.next]?.ms <= positionMs) player.next++;
    if (start === player.next) return;
    term.write(events.slice(start, player.next).map(event => event.text).join(''), () => setFrame(screen(term, footer)));
  }, [player, positionMs, footer]);

  useLayoutEffect(() => {
    const box = viewport.current;
    if (!box || !frame) return;
    const output = box.children[frame.focus] as HTMLElement;
    if (output) box.scrollTop = output.offsetTop + output.offsetHeight - box.clientHeight * .8;
  }, [frame]);

  return <section className="mk-term" aria-label={title} data-position-ms={positionMs} data-state={frame ? 'controlled' : 'loading'}>
    <div className="mk-term-screen" tabIndex={0} ref={viewport}>
      {frame ? frame.lines.map((runs, i) => <div key={i}>
        {runs.map((run, j) => <span key={j} style={run.style}>{run.text}</span>)}
      </div>) : <span role="status">{failed ? 'The recording could not load.' : 'Opening the terminal…'}</span>}
    </div>
  </section>;
});
