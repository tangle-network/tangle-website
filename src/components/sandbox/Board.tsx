import { memo, useState } from 'react';
import { RunFanout, TerminalStage, useRunClock } from '@tangle-network/ui/story';
import '@tangle-network/ui/styles/story-run.css';
import { endOf, specRun } from '../../data/benchmark';
import './board.css';

// Three recorded agents on one clock (src/data/benchmark.ts), each terminal under its own card. It opens at 39 s, with
// Claude Code done and the other two at work.
const FROM = 39_000, END = endOf(specRun);

// The terminals repaint four times a second; the clock ticks every frame.
const Terminals = memo(function Terminals({ at, active }: { at: number; active: string }) {
  return <div className="board-terminals" inert>{specRun.runs.map((r) => (
    <div key={r.id} data-active={r.id === active}><TerminalStage runs={[r]} activeId={r.id} clockMs={at} clock={false} sandbox={false} /></div>
  ))}</div>;
});

export default function Board() {
  const { ref, clockMs, still } = useRunClock<HTMLDivElement>({ endMs: END - FROM, holdMs: 4000 });
  const [active, setActive] = useState(specRun.runs[1].id);
  const at = still ? END : Math.min(END, FROM + clockMs);
  return (
    <div className="board" ref={ref}>
      <RunFanout task={specRun.task} runs={specRun.runs} clockMs={at} activeId={active} onSelect={setActive} still={still} clock={false} sandbox={false} />
      <Terminals at={at === END ? END : Math.floor(at / 250) * 250} active={active} />
    </div>
  );
}
