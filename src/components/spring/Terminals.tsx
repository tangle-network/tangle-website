import { useState } from 'react';
import { SegmentedControl } from '@tangle-network/ui/primitives';
import { type AgentRun, useRunClock } from '@tangle-network/ui/story';
import Replay from './Replay';

export default function Terminals({ runs }: { runs: AgentRun[] }) {
  const [active, select] = useState(runs[0].id);
  const run = runs.find(r => r.id === active) ?? runs[0];
  // Both recordings share their original clock. Open after login, with the prompt on screen.
  const speed = 6;
  const first = 18_000;
  const endMs = (Math.max(...runs.map(r => r.endMs || 0)) - first) / speed;
  const { ref, clockMs } = useRunClock({ endMs });
  return <div ref={ref} className="sp-tui">
    <SegmentedControl aria-label="Agent terminal" value={active} onValueChange={select}
      options={runs.map(({ id, agent }) => ({
        value: id, label: <span className="sp-agent"><img src={agent.logo} alt="" />{agent.name}</span>,
      }))} />
    <Replay run={run} clockMs={first + clockMs * speed} rows={30} />
  </div>;
}
