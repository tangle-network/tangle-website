import { useState, useEffect, memo } from 'react';
import RunPicker from './RunPicker';
import { type AgentRun, useRunClock } from '@tangle-network/ui/story';
import Replay, { preload } from './Replay';
import Workbench from './Workbench';

const Cast = memo(Replay);

function Screen({ run, duration }: { run: AgentRun; duration: number }) {
  const speed = 6;
  const first = 18_000;
  const { ref, clockMs } = useRunClock({ endMs: (duration - first) / speed });
  return <div ref={ref} className="sp-tui" id="tui">
    <Cast key={run.id} run={run} clockMs={first + Math.floor(clockMs / 125) * 125 * speed} rows={30} />
  </div>;
}

export default function Terminals({ runs, baselineContent, files }: {
  runs: AgentRun[]; baselineContent: string; files: Record<string, string>;
}) {
  const [active, select] = useState(runs[0].id);
  useEffect(() => { runs.forEach(r => { void preload(r.id); }); }, [runs]);
  const run = runs.find(r => r.id === active) ?? runs[0];
  return <>
    <RunPicker runs={runs} label="Agent terminal and files" current={active} onChange={select} />
    <div className="run-pair">
      <Screen run={run} duration={Math.max(...runs.map(r => r.endMs ?? 0))} />
      <Workbench active={active} baselineContent={baselineContent} files={files} />
    </div>
  </>;
}
