import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import type { Terminal } from '@xterm/xterm';
import { story } from './agent-story';

type Line = { text: string; accent: boolean };
export type Shot = { ms: number; rows: number[]; cursor: number };
export type Recording = { lines: Line[]; shots: Shot[] };
export type Poster = { ms: number; lines: Line[]; cursor: number };
const pending = new Map<string, Promise<Recording>>();

export function sessionFrames(id: string) {
  if (!pending.has(id)) pending.set(id, decode(id));
  return pending.get(id)!;
}

async function decode(id: string): Promise<Recording> {
  const clip = story[id];
  const [header, ...lines] = (await readFile('public' + clip.cast, 'utf8')).trimEnd().split('\n');
  const size = JSON.parse(header);
  const Xterm = createRequire(import.meta.url)('@xterm/xterm').Terminal;
  const term: Terminal = new Xterm({ cols: size.width, rows: size.height, scrollback: 0, allowProposedApi: true });
  const batches = new Map<number, string>();
  for (const line of lines) {
    const [seconds, kind, output] = JSON.parse(line);
    if (kind !== 'o') continue;
    const ms = Math.min(clip.durationMs, Math.ceil(seconds * 4) * 250);
    batches.set(ms, (batches.get(ms) ?? '') + output);
  }
  const film: Recording = {lines: [], shots: []};
  const index = new Map<string, number>();
  try {
    for (const [ms, bytes] of batches) {
      await new Promise<void>(done => term.write(bytes, done));
      const buf = term.buffer.active;
      const rows = Array.from({length: term.rows}, (_, i) => {
        const line = buf.getLine(buf.viewportY + i)!;
        const text = line.translateToString(true);
        const key = text;
        let pos = index.get(key);
        if (pos === undefined) {
          const cell = line.getCell(Math.max(0, text.search(/\S/)));
          pos = film.lines.push({text, accent: !!cell && (!cell.isFgDefault() || !!cell.isBold())}) - 1;
          index.set(key, pos);
        }
        return pos;
      });
      const prev = film.shots.at(-1);
      if (prev?.rows.every((row, i) => row === rows[i])) continue;
      const edited = rows.findLastIndex((row, i) => row !== prev?.rows[i] && i < rows.length - 4 && film.lines[row].text.trim());
      film.shots.push({ms, rows, cursor: edited >= 0 ? edited : buf.cursorY});
    }
  } finally {
    term.dispose();
  }
  if (!film.shots.length) throw new Error('Empty terminal recording: ' + id);
  return film;
}

export async function sessionPoster(id: string): Promise<Poster> {
  const film = await sessionFrames(id);
  const start = id === 'codex' ? 4900 : id === 'prime' ? 7550 : 2400;
  const shot = film.shots.find(s => s.ms >= start && s.rows.some(n => film.lines[n].text.trim())) ?? film.shots[0];
  return {ms: shot.ms, lines: shot.rows.map(n => film.lines[n]), cursor: shot.cursor};
}
