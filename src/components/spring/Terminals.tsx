import { memo } from 'react';
import { type AgentRun, useRunClock } from '@tangle-network/ui/story';
import Replay from './Replay';
import ArtifactDialog from './ArtifactDialog';

const Cast = memo(Replay);

export default function Terminals({ runs, baselineContent, files }: {
  runs: AgentRun[]; baselineContent: string; files: Record<string, string>;
}) {
  const speed = 6;
  const first = 18_000;
  const duration = Math.max(...runs.map(r => r.endMs ?? 0));
  const { ref, clockMs } = useRunClock({ endMs: (duration - first) / speed });
  const time = first + Math.floor(clockMs / 125) * 125 * speed;
  return <div ref={ref} className="run-pair" id="tui">
    {runs.map(run => <div key={run.id} className="sp-tui">
      <Cast run={run} clockMs={Math.min(time, run.endMs ?? duration)} rows={30} />
      <ArtifactDialog run={run} baselineContent={baselineContent} files={files} />
    </div>)}
  </div>;
}
