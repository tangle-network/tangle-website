import { useEffect, useState } from 'react';
import { PaintingStage, RunBoard, RunFanout, useRunClock } from '@tangle-network/ui/story';
import { endOf, evolveRun, specRun } from '../../data/benchmark';

// One task wired to several coding agents, each in its own sandbox, on one clock (src/data/benchmark.ts). The home page
// shows the wires and cards alone; /runs/five-agents/ shows the whole board with the terminal and the timeline.

const BENCHMARKS = { spec: specRun, evolve: evolveRun };
type Props = { benchmark: keyof typeof BENCHMARKS; board?: boolean };
// A benchmark plays in at most this long. A longer one plays faster; the clocks on screen still read the run's own time.
const PLAY_MS = 80_000;

export default function BenchmarkBoard({ benchmark, board = false }: Props) {
  const b = BENCHMARKS[benchmark];
  const end = endOf(b);
  const speed = Math.max(1, end / PLAY_MS);
  const { ref, clockMs, still } = useRunClock<HTMLDivElement>({ endMs: end / speed, holdMs: 4000 });
  const at = still ? end : Math.min(end, clockMs * speed);
  const [active, setActive] = useState<string>();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (board) return <div ref={ref}>{mounted && <RunBoard task={b.task} runs={b.runs} scoreLabel={b.scoreLabel} clockMs={at} />}</div>;
  return (
    <PaintingStage painting={{ src: '/images/company-switchyard.webp', focus: [60, 45], zoom: 1.4 }} tone="night">
      <div ref={ref}>
        <RunFanout task={b.task} runs={b.runs} clockMs={at} activeId={active} onSelect={setActive} still={still} />
      </div>
    </PaintingStage>
  );
}
