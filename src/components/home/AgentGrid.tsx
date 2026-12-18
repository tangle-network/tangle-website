import { useRef } from 'react';
import { TerminalReplay } from '@tangle-network/ui/marketing';
import { useLoop } from '../harnesses/loop';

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

const clock = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const usd = (v: number) => `$${v.toFixed(v < 1 ? 3 : 2)}`;

export default function AgentGrid({ tiles, totalMs, title }: Props) {
  // About a minute for the whole run. It plays by itself while the wall is on screen and starts again after its finished
  // frame (useLoop); the server draws the finished wall.
  const speed = Math.max(1, Math.round(totalMs / 60_000));
  const root = useRef<HTMLDivElement>(null);
  const { t, playing, stopped, toggle } = useLoop(root, { startMs: 0, endMs: totalMs, speed, tickMs: 100, holdMs: 4000 });

  const now = Math.min(t, totalMs);
  const spent = tiles.reduce((sum, tile) => {
    const span = Math.max(1, tile.endMs - tile.startMs);
    return sum + tile.usd * Math.min(1, Math.max(0, (now - tile.startMs) / span));
  }, 0);
  const done = tiles.filter(tile => now >= tile.endMs).length;

  return (
    <div className="agrid" ref={root} data-state={playing ? 'playing' : 'paused'}>
      <div className="agrid-bar">
        <span className="agrid-count">{tiles.length} agents</span>
        <span className="agrid-clock" role="timer" aria-label={`Run time ${clock(now)} of ${clock(totalMs)}`}>
          <span>{clock(now)}</span> / {clock(totalMs)}<em> · {speed > 1 ? `${speed}× speed` : 'real time'}</em>
        </span>
        <span className="agrid-spent">{done === tiles.length ? 'Done' : `${done} done`} · {usd(spent)}</span>
        <button type="button" className="agrid-hold" aria-pressed={stopped} onClick={toggle}>Pause the replay</button>
      </div>
      <ol className="agrid-tiles" aria-label={title} data-count={tiles.length}>
        {tiles.map(tile => {
          const at = now - tile.startMs;
          // A finished tile reads as passed only when the test suite says so, never on the agent's own word.
          const passed = tile.tests ? tile.tests.pass === tile.tests.total : tile.status === 'completed';
          const state = at < 0 ? 'waiting' : now < tile.endMs ? 'working' : passed ? 'passed' : 'unfinished';
          return (
            <li className="agrid-tile" id={`run-${tile.id}`} data-state={state} key={tile.id}>
              <header>
                <img src={tile.logo} alt="" width="20" height="20" loading="lazy" decoding="async" />
                <strong>{tile.name}</strong>
                <span className="agrid-state">
                  {state === 'waiting' ? 'starting' : state === 'working' ? clock(at)
                    : tile.tests ? (passed ? '✓ All tests pass' : `${tile.tests.pass} of ${tile.tests.total} tests pass`)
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
