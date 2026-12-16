import { useEffect, useRef, useState } from 'react';
import { TerminalReplay } from '@tangle-network/ui/marketing';

// The hero's terminal wall: one recorded production run, several coding agents each in its own sandbox, replayed on one
// clock. Each tile plays its harness's own terminal recording (asciinema) at the moment the recording saw it, so the
// tiles stay in step with each other and with the clock and cost above them. Data: src/data/recordings/agent-grid.ts.

export type GridTile = {
  id: string;
  name: string;
  logo: string;
  version: string;
  model: string | null;
  /** Whose account paid for the model, e.g. "Claude plan". */
  credential: string;
  sandboxId: string;
  cast: string;
  /** When this agent's terminal started, from the run's start. */
  startMs: number;
  /** When it stopped: the harness finished, or the run's time limit. */
  endMs: number;
  status: 'completed' | 'timeout' | 'failed';
  tests: { pass: number; total: number } | null;
  usd: number;
};

type Props = { tiles: GridTile[]; totalMs: number; title: string };

const TICK = 100;
const clock = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const usd = (v: number) => `$${v.toFixed(v < 1 ? 3 : 2)}`;

export default function AgentGrid({ tiles, totalMs, title }: Props) {
  // About a minute for the whole run, then a pause on the finished wall, then again.
  const speed = Math.max(1, Math.round(totalMs / 60_000));
  const hold = 6_000 * speed;
  const root = useRef<HTMLDivElement>(null);
  const [t, setT] = useState(totalMs); // the server and reduced motion draw the finished wall
  const [playing, setPlaying] = useState(false);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    // Reduced motion keeps the finished wall; otherwise the replay starts from 0:00 the first time it is in view.
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let started = false;
    const observer = new IntersectionObserver(([entry]) => {
      setSeen(entry.isIntersecting);
      if (entry.isIntersecting && !still && !started) {
        started = true;
        setT(0);
        setPlaying(true);
      }
    }, { threshold: .15 });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!playing || !seen) return;
    const id = window.setInterval(() => setT(v => (v + TICK * speed > totalMs + hold ? 0 : v + TICK * speed)), TICK);
    return () => window.clearInterval(id);
  }, [playing, seen, speed, totalMs, hold]);

  const now = Math.min(t, totalMs);
  const spent = tiles.reduce((sum, tile) => {
    const span = Math.max(1, tile.endMs - tile.startMs);
    return sum + tile.usd * Math.min(1, Math.max(0, (now - tile.startMs) / span));
  }, 0);
  const done = tiles.filter(tile => now >= tile.endMs).length;

  return (
    <div className="agrid" ref={root} data-state={playing ? 'playing' : 'paused'}>
      <div className="agrid-bar">
        <span className="agrid-count">{tiles.length} agents · {tiles.length} sandboxes</span>
        <span className="agrid-clock" role="timer" aria-label={`Run time ${clock(now)} of ${clock(totalMs)}`}>
          <span>{clock(now)}</span> / {clock(totalMs)}<em> · {speed > 1 ? `${speed}× speed` : 'real time'}</em>
        </span>
        <span className="agrid-spent">{done === tiles.length ? 'all done' : `${done} of ${tiles.length} done`} · {usd(spent)}</span>
        <button type="button" className="agrid-toggle" onClick={() => {
          if (!playing && t >= totalMs) setT(0);
          setPlaying(!playing);
        }} aria-label={playing ? 'Pause the replay' : 'Play the replay'}>
          {playing ? 'Pause' : t >= totalMs ? 'Replay' : 'Play'}
        </button>
      </div>
      <ol className="agrid-tiles" aria-label={title} data-count={tiles.length}>
        {tiles.map(tile => {
          const at = now - tile.startMs;
          // A finished tile reads as passed only when the test suite says so, never on the agent's own word.
          const passed = tile.tests ? tile.tests.pass === tile.tests.total : tile.status === 'completed';
          const state = at < 0 ? 'waiting' : now < tile.endMs ? 'working' : passed ? 'passed' : 'unfinished';
          return (
            <li className="agrid-tile" data-state={state} key={tile.id}>
              <header>
                <img src={tile.logo} alt="" width="20" height="20" loading="lazy" decoding="async" />
                <strong>{tile.name}</strong>
                <code title="Sandbox id">{tile.sandboxId}</code>
                <span className="agrid-state">
                  {state === 'waiting' ? 'starting' : state === 'working' ? clock(at)
                    : tile.tests ? <>{passed ? '✓ ' : ''}{tile.tests.pass}/{tile.tests.total}<span className="agrid-unit"> tests pass</span></>
                    : tile.status === 'timeout' ? 'time limit' : tile.status}
                </span>
              </header>
              <TerminalReplay src={tile.cast} title={`${tile.name} terminal, recorded in ${tile.sandboxId}`}
                positionMs={Math.max(0, at)} />
              <footer>
                <span>{[tile.version, tile.model, tile.credential].filter(Boolean).join(' · ')}</span>
                <span>{now >= tile.endMs ? `${clock(tile.endMs - tile.startMs)} · ${usd(tile.usd)}` : ''}</span>
              </footer>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
