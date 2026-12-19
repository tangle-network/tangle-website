import { PaintingStage, TerminalStage, useRunClock, type AgentRun } from '@tangle-network/ui/story';
import { TerminalReplay } from '@tangle-network/ui/marketing';
import run from '../../data/long-run.json';

// The long run, played back: a cut of Claude Code's 5 h 33 min terminal (scripts/recordings/record-long-run.md) on the
// shared terminal stage, whose header keeps the run's real clock and test count for the moment on screen, and the
// test count for the whole run drawn under it with that moment marked. The cut plays by itself while it is on screen and
// loops; reduced motion shows its last frame.

const END = run.score[run.score.length - 1][0];
const claude = { id: 'claude-code', name: 'Claude Code', logo: '/images/harness/claude-code.svg', model: { name: 'Sonnet 5.5' } };

/** Where the run was at this moment of the cut. */
function runTime(clipMs: number) {
  const seg = run.segments.find((s) => clipMs >= s.clipFromMs && clipMs < s.clipToMs) ?? run.segments[run.segments.length - 1];
  const span = seg.clipToMs - seg.clipFromMs;
  const part = span ? Math.min(1, Math.max(0, (clipMs - seg.clipFromMs) / span)) : 1;
  return seg.runFromMs + part * (seg.runToMs - seg.runFromMs);
}

const W = 640, H = 168, PAD = { l: 44, r: 12, t: 12, b: 26 };
const HOURS = Math.ceil(END / 3_600_000);
const x = (ms: number) => PAD.l + (ms / (HOURS * 3_600_000)) * (W - PAD.l - PAD.r);
const y = (n: number) => PAD.t + (1 - n / run.facts.tests.total) * (H - PAD.t - PAD.b);
// The score as steps: it holds until the next pass ends, then jumps to that pass's count.
const stepsTo = (until: number) => run.score.filter(([t]) => t <= until)
  .map(([t, n], i) => `${i ? `H${x(t).toFixed(1)}` : `M${x(t).toFixed(1)},${y(0).toFixed(1)}`}V${y(n).toFixed(1)}`).join('');
const steps = stepsTo(END);
const stop = run.score[6][0];

function ScoreCurve({ at }: { at: number }) {
  const now = run.score.filter(([t]) => t <= at).at(-1)![1];
  const sofar = `${stepsTo(at)}H${x(at).toFixed(1)}`;
  return (
    <svg className="lr-curve" viewBox={`0 0 ${W} ${H}`} role="img"
      aria-label={`Tests passing over the run: 0 at the start, ${run.facts.tests.passed.toLocaleString('en-US')} of ${run.facts.tests.total.toLocaleString('en-US')} after ${run.facts.passes} passes.`}>
      {[0, 2000, 4000].map((n) => (
        <g key={n}>
          <line x1={PAD.l} x2={W - PAD.r} y1={y(n)} y2={y(n)} className="lr-grid" />
          <text x={PAD.l - 8} y={y(n) + 4} textAnchor="end" className="lr-axis">{n.toLocaleString('en-US')}</text>
        </g>
      ))}
      {Array.from({ length: HOURS + 1 }, (_, h) => (
        <text key={h} x={x(h * 3_600_000)} y={H - 6} textAnchor="middle" className="lr-axis">{h} h</text>
      ))}
      <line x1={x(stop)} x2={x(stop)} y1={PAD.t} y2={H - PAD.b} className="lr-stop" />
      <path d={`${steps}H${x(END).toFixed(1)}`} className="lr-line lr-line-all" />
      <path d={`${sofar}V${y(0).toFixed(1)}H${x(0).toFixed(1)}Z`} className="lr-area" />
      <path d={sofar} className="lr-line" />
      <line x1={x(at)} x2={x(at)} y1={PAD.t} y2={H - PAD.b} className="lr-head" />
      <circle cx={x(at)} cy={y(now)} r="4.5" className="lr-dot" />
    </svg>
  );
}

export default function LongRun() {
  const { ref, clockMs, still } = useRunClock<HTMLDivElement>({ endMs: run.clipMs, holdMs: 3000 });
  const clip = still ? run.clipMs : clockMs;
  const at = runTime(clip);
  const agentRun: AgentRun = {
    id: 'js-engine', agent: claude, sandboxId: run.facts.sandboxId, startMs: 0, endMs: END, outcome: 'passed',
    checks: { total: run.facts.tests.total, done: 0, steps: run.score.slice(1).map(([atMs, done]) => ({ atMs, done })) },
    terminal: { kind: 'live', node: <TerminalReplay src="/recordings/long-run/js-engine.cast" positionMs={clip} fontSize={12}
      title="Claude Code building a JavaScript engine in a Tangle sandbox" /> },
  };
  return (
    <PaintingStage painting={{ src: '/images/router-workshop.webp', focus: [50, 40] }} tone="night">
      <div className="lr" ref={ref}>
        <TerminalStage runs={[agentRun]} clockMs={clip >= run.clipMs ? END : at} prompt={run.facts.prompt} />
        <ScoreCurve at={clip >= run.clipMs ? END : at} />
      </div>
    </PaintingStage>
  );
}
