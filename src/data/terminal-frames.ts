import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import type { Terminal } from '@xterm/xterm';
import { story } from './agent-story';
import { evolveRun } from './benchmark';

// Replay the unmodified asciinema streams at their native column count during
// prerendering. A page only needs the changed rows, not a terminal emulator.
export type RunFrame = { ms: number; cursor: number; rows: number[] };
export type CellRun = [text: string, foreground: number, bold: boolean];
export type Film = { lines: CellRun[][]; frames: RunFrame[] };
const cli = Object.fromEntries(evolveRun.runs.map(run => {
  if (run.terminal?.kind !== 'cast') throw new Error('Expected a recorded run');
  return [run.id, { cast: run.terminal.src, durationMs: run.endMs! }];
}));
const sources = { ...story, ...cli };
const cache = new Map<string, Promise<Film>>();
export const recordingPaths = () => Object.keys(sources).map(id => ({ params: { id } }));
export function prepare(id: string) {
  if (!cache.has(id)) cache.set(id, decode(id));
  return cache.get(id)!;
}
async function decode(id: string): Promise<Film> {
  const { cast, durationMs } = sources[id];
  const [head, ...events] = (await readFile('public' + cast, 'utf8')).trim().split('\n');
  const { width, height } = JSON.parse(head);
  const Xterm = createRequire(import.meta.url)('@xterm/xterm').Terminal;
  const terminal: Terminal = new Xterm({ cols: width, rows: height, scrollback: 0, allowProposedApi: true });
  const film: Film = { lines: [], frames: [] };
  const ids = new Map<string, number>();
  const tick = cli[id] ? 750 : 125;
  const batches = new Map<number, string>();
  for (const event of events) {
    const [s, kind, text] = JSON.parse(event);
    if (kind !== 'o') continue;
    const ms = Math.min(durationMs, Math.ceil(s * 1000 / tick) * tick);
    batches.set(ms, (batches.get(ms) ?? '') + text);
  }
  try {
    for (const [ms, output] of batches) {
      await new Promise<void>(done => terminal.write(output, done));
      const buffer = terminal.buffer.active;
      const rows = Array.from({ length: terminal.rows }, (_, row) => {
        const line = buffer.getLine(row + buffer.viewportY)!;
        const parts: CellRun[] = [];
        for (let i = 0; i < terminal.cols; i++) {
          const cell = line.getCell(i)!;
          if (!cell.getWidth()) continue;
          const text = cell.getChars() || ' ';
          const color = cell.isFgDefault() ? -1 : cell.isFgRGB() ? 256 + cell.getFgColor() : cell.getFgColor();
          const bold = !!cell.isBold();
          const last = parts.at(-1);
          if (last && (text === ' ' || (last[1] === color && last[2] === bold))) last[0] += text;
          else parts.push([text, color, bold]);
        }
        const end = parts.at(-1);
        if (end) end[0] = end[0].trimEnd();
        if (end && !end[0]) parts.pop();
        const key = JSON.stringify(parts);
        if (!ids.has(key)) ids.set(key, film.lines.push(parts) - 1);
        return ids.get(key)!;
      });
      const prev = film.frames.at(-1);
      if (!prev || prev.cursor !== buffer.cursorY || prev.rows.some((n, i) => n !== rows[i])) {
        film.frames.push({ ms, cursor: buffer.cursorY, rows });
      }
    }
  } finally {
    terminal.dispose();
  }
  if (!film.frames.length) throw new Error('No recorded terminal output in ' + cast);
  return film;
}
