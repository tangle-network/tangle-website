import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { TerminalStage, type AgentRun } from '@tangle-network/ui/story';
import type { CellRun, Film, RunFrame } from '../../data/terminal-frames';

const films = new Map<string, Promise<Film>>();
export function preload(id: string) {
  if (!films.has(id)) {
    const read = fetch('/recordings/' + id + '.json').then(res => {
      if (!res.ok) throw new Error('Could not open recording');
      return res.json() as Promise<Film>;
    });
    films.set(id, read);
    read.catch(() => films.delete(id));
  }
  return films.get(id)!;
}

const palette = ['#a9aabd','#ff978d','#85edbd','#ffce67','#9ebdff','#c6a4ff','#87e0ff','#eeeefa'];
function foreground(n: number) {
  if (n < 0) return;
  if (n < 16) return palette[n % 8];
  const rgb = n >= 256 ? [n - 256 >> 16, (n - 256 >> 8) & 255, (n - 256) & 255]
    : n >= 232 ? Array(3).fill(8 + (n - 232) * 10)
    : [36, 6, 1].map(step => [0, 95, 135, 175, 215, 255][Math.floor((n - 16) / step) % 6]);
  // Lift dim colors so the TUI stays readable against the shared terminal ink.
  const lift = Math.max(0, 142 - (rgb[0] + 2 * rgb[1] + rgb[2]) / 4);
  return 'rgb(' + rgb.map(channel => Math.min(255, Math.round(channel + lift))).join(',') + ')';
}
const Row = memo(function Row({ parts }: { parts: CellRun[] }) {
  return <div>{parts.map(([text, color, bold], i) => <span key={i}
    style={{ color: foreground(color), fontWeight: bold ? 650 : undefined }}>{text}</span>)}</div>;
});

const Screen = memo(function Screen({ film, frame, id }: { film: Film; frame: RunFrame; id: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const previous = useRef<RunFrame | undefined>(undefined);
  useLayoutEffect(() => {
    const box = ref.current!;
    const last = previous.current;
    const lines = frame.rows;
    const content = lines.map(i => film.lines[i].map(part => part[0]).join(''));
    const first = content.findIndex(line => line.trim());
    let at = frame.cursor;
    if (!last || frame.ms <= last.ms) {
      at = id === 'codex' ? content.findIndex(line => line.includes('Ship time')) : first;
      if (at < 0) at = first;
    } else {
      // Use the last changed content row when a full-screen app leaves the cursor in its input field.
      const changed = lines.findLastIndex((line, i) => i < lines.length - 4 && line !== last.rows[i] && content[i].trim());
      if (changed >= 0) at = changed;
    }
    if (!box.matches(':focus-within, :hover') || !last) {
      const row = box.children[Math.max(0, at)] as HTMLElement;
      box.scrollTop = Math.max(0, row.offsetTop - box.clientHeight * (last ? .62 : .2));
    }
    previous.current = frame;
  }, [film, frame, id]);
  return <div className="cast-screen" ref={ref} tabIndex={0} role="region" aria-label="Terminal output" aria-live="off">
    {frame.rows.map((line, row) => <Row key={row} parts={film.lines[line]} />)}
  </div>;
});

export default function Replay({ run, clockMs, rows = 32 }: { run: AgentRun; clockMs: number; rows?: number }) {
  const [film, setFilm] = useState<Film>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let current = true;
    preload(run.id).then(data => { if (current) setFilm(data); }, () => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [run.id]);
  const frame = film?.frames.findLast(frame => frame.ms <= clockMs) ?? film?.frames[0];
  const screen = film && frame ? <Screen film={film} frame={frame} id={run.id} />
    : <div className="cast-screen" role="status">{failed ? 'Recording unavailable' : 'Opening terminal…'}</div>;
  return <TerminalStage clock={false} sandbox="tangle" rows={rows} clockMs={clockMs}
    runs={[{ ...run, terminal: { kind: 'live', node: screen } }]} />;
}
