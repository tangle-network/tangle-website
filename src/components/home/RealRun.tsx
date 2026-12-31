import { useMemo, type CSSProperties } from 'react';
import { TerminalStage, useRunClock, type AgentRef } from '@tangle-network/ui/story';
import { RunNow, TestStrip } from '../watch/RunNow';
import { lapse, type TestSpan, type WatchStep } from '../watch/run-time';
import '@tangle-network/ui/styles/story-run.css';
import '../watch/watch.css';
import './real-run.css';

// The recorded run of /watch/prettier-bootstrap/, on the homepage. The terminal holds only what the record holds: the
// message we sent, the agent's commands, and the line each one printed (data/watch.ts reads them from run.json). It
// needs no file of its own, so the 2 MB screen recording loads only on the run's page.

export default function RealRun({ agent, sandboxId, task, endMs, steps, tests, hourly, onBeforeMs }: {
  agent: AgentRef; sandboxId: string; task: string; endMs: number; steps: WatchStep[]; tests: TestSpan[]; hourly: number; onBeforeMs: number;
}) {
  const time = useMemo(() => lapse(steps, endMs), [steps, endMs]);
  const { ref, clockMs, still } = useRunClock<HTMLDivElement>({ endMs: time.totalMs, holdMs: 6000 });
  const ms = still ? endMs : time.real(clockMs);
  const past = steps.filter((step, index) => index === 0 || step.atMs <= ms);
  const log = (
    <div className="wr-log" tabIndex={0} role="region" aria-label="What the agent ran and what came back"><div>
      <p>{task}</p>
      {past.map(({ atMs, log: { command, result, doneMs = atMs } }) => result && (
        <div key={atMs}><b>$ {command.split('\n')[0]}</b>{doneMs <= ms ? result : <i>Still running</i>}</div>
      ))}
    </div></div>
  );
  return (
    <div className="real-run" ref={ref}>
      <RunNow ms={ms} endMs={endMs} step={past.at(-1)!} tests={tests} hourly={hourly} onBeforeMs={onBeforeMs} />
      <div className="real-run-line" style={{ '--at': ms / endMs } as CSSProperties}><TestStrip tests={tests} endMs={endMs} /></div>
      <TerminalStage runs={[{ id: 'run', agent, sandboxId, startMs: 0, endMs, outcome: 'passed', result: 'Finished', terminal: { kind: 'live', node: log } }]}
        clockMs={ms} clock={false} sandbox={false} rows={18} />
    </div>
  );
}
