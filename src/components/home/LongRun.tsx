import { useEffect, useState, type RefObject } from 'react';
import { PaintingStage, TerminalStage, useRunClock, type AgentRun } from '@tangle-network/ui/story';
import { TerminalReplay } from '@tangle-network/ui/marketing';
import run from '../../data/long-run.json';

// The long run as a time-lapse: Claude Code's own screen, about two seconds from the middle of each of its 20 passes
// (scripts/recordings/record-long-run.md), on the shared terminal stage, whose header says how many tests pass at the
// moment on screen. Under it, the test count for the whole run, its head sweeping each pass at a steady rate. The cut
// plays by itself while it is on screen and loops; reduced motion shows its last frame.

const END = run.score[run.score.length - 1][0];
const claude = { id: 'claude-code', name: 'Claude Code', logo: '/images/harness/claude-code.svg', model: { name: 'Sonnet 5.5' } };

/** Where the run was at this moment of the cut. */
function runTime(clipMs: number) {
  const seg = run.segments.find((s) => clipMs >= s.clipFromMs && clipMs < s.clipToMs) ?? run.segments[run.segments.length - 1];
  const span = seg.clipToMs - seg.clipFromMs;
  const part = span ? Math.min(1, Math.max(0, (clipMs - seg.clipFromMs) / span)) : 1;
  return seg.runFromMs + part * (seg.runToMs - seg.runFromMs);
}

const HOURS = Math.ceil(END / 3_600_000);
const stop = run.score[6][0];

/** The test count over the whole run, drawn one viewBox unit to a pixel of its box so its labels stay readable. */
function ScoreCurve({ at, width }: { at: number; width: number }) {
  const W = Math.round(Math.min(1200, Math.max(320, width))), H = width < 720 ? 176 : 200;
  const PAD = { l: 48, r: 18, t: 36, b: 48 };
  const x = (ms: number) => PAD.l + (ms / (HOURS * 3_600_000)) * (W - PAD.l - PAD.r);
  const y = (n: number) => PAD.t + (1 - n / run.facts.tests.total) * (H - PAD.t - PAD.b);
  // The score as steps: it holds until the next pass ends, then jumps to that pass's count.
  const stepsTo = (until: number) => run.score.filter(([t]) => t <= until)
    .map(([t, n], i) => `${i ? `H${x(t).toFixed(1)}` : `M${x(t).toFixed(1)},${y(0).toFixed(1)}`}V${y(n).toFixed(1)}`).join('');
  const now = run.score.filter(([t]) => t <= at).at(-1)![1];
  const sofar = `${stepsTo(at)}H${x(at).toFixed(1)}`;
  return (
    <svg className="lr-curve" viewBox={`0 0 ${W} ${H}`} role="img"
      aria-label={`Tests passing over the run: 0 at the start, ${run.facts.tests.passed.toLocaleString('en-US')} of ${run.facts.tests.total.toLocaleString('en-US')} after ${run.facts.passes} passes.`}>
      <text x={PAD.l} y={16} className="lr-label">Tests passed</text>
      <text x={(PAD.l + W - PAD.r) / 2} y={H - 5} textAnchor="middle" className="lr-label">Elapsed time (hours)</text>
      {[0, 2000, 4000].map((n) => (
        <g key={n}>
          <line x1={PAD.l} x2={W - PAD.r} y1={y(n)} y2={y(n)} className="lr-grid" />
          <text x={PAD.l - 8} y={y(n) + 4} textAnchor="end" className="lr-axis">{n.toLocaleString('en-US')}</text>
        </g>
      ))}
      {Array.from({ length: HOURS + 1 }, (_, h) => (
        <text key={h} x={x(h * 3_600_000)} y={H - 27} textAnchor="middle" className="lr-axis">{h}</text>
      ))}
      <line x1={x(stop)} x2={x(stop)} y1={PAD.t} y2={H - PAD.b} className="lr-stop" />
      <path d={`${stepsTo(END)}H${x(END).toFixed(1)}`} className="lr-line lr-line-all" />
      <path d={`${sofar}V${y(0).toFixed(1)}H${x(0).toFixed(1)}Z`} className="lr-area" />
      <path d={sofar} className="lr-line" />
      <line x1={x(at)} x2={x(at)} y1={PAD.t} y2={H - PAD.b} className="lr-head" />
      <circle cx={x(at)} cy={y(now)} r="5" className="lr-dot" />
    </svg>
  );
}

/** The width of an element, followed as it changes. */
function useWidth(box: RefObject<HTMLElement | null>) {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, [box]);
  return width;
}

export default function LongRun() {
  const { ref, clockMs, still } = useRunClock<HTMLDivElement>({ endMs: run.clipMs, holdMs: 3000 });
  const width = useWidth(ref) || 1000; // the server draws it at a desktop width; the browser measures
  const clip = still ? run.clipMs : clockMs;
  const at = runTime(clip);
  // The text size the stage picks for its own recordings, from the width its screen has (the stage less its padding).
  // A phone keeps that size and scrolls the 120 columns sideways inside the stage's wide box.
  const screen = width - (width <= 640 ? 26 : 42);
  const fontSize = screen >= 1040 ? 15 : screen >= 720 ? 13 : 12;
  const narrow = screen > 0 && screen < 720;
  const replay = <TerminalReplay key={fontSize} src="/recordings/long-run/js-engine.cast" positionMs={clip} fontSize={fontSize}
    title="Claude Code building a JavaScript engine in a Tangle sandbox" />;
  const agentRun: AgentRun = {
    id: 'js-engine', agent: claude, sandboxId: run.facts.sandboxId, startMs: 0, endMs: END, outcome: 'passed',
    checks: { total: run.facts.tests.total, done: 0, steps: run.score.slice(1).map(([atMs, done]) => ({ atMs, done })) },
    terminal: { kind: 'live', node: narrow ? <div className="sr-stage-wide">{replay}</div> : replay },
  };
  return (
    <PaintingStage painting={{ src: '/images/router-workshop.webp', focus: [50, 40] }} tone="night">
      <div className="lr" ref={ref}>
        <TerminalStage runs={[agentRun]} clockMs={clip >= run.clipMs ? END : at} prompt={run.facts.prompt} rows={narrow ? 24 : 33}
          clock={false} sandbox="tangle" />
        <ScoreCurve at={clip >= run.clipMs ? END : at} width={width} />
      </div>
    </PaintingStage>
  );
}
