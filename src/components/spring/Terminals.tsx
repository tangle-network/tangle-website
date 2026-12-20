import { useState } from 'react';
import { SegmentedControl } from '@tangle-network/ui/primitives';
import { type AgentRun, TerminalStage, useRunClock } from '@tangle-network/ui/story';

export default function Terminals({ runs }: { runs: AgentRun[] }) {
  const [active, select] = useState(runs[0].id);
  const speed = 6;
  const endMs = Math.max(...runs.map(r => r.endMs || 0)) / speed;
  const { ref, clockMs } = useRunClock({ endMs });
  return <div ref={ref} className="sp-tui">
    <SegmentedControl aria-label="Agent terminal" value={active} onValueChange={select}
      options={runs.map(r => ({ value: r.id, label: r.agent.name }))} />
    <TerminalStage runs={runs} activeId={active} clockMs={clockMs * speed} rows={30} sandbox="tangle" clock={false} />
  </div>;
}
