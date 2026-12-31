import { useMemo, type CSSProperties } from 'react';
import { TerminalStage, useRunClock, type AgentRef } from '@tangle-network/ui/story';
import { RunNow, TestStrip } from '../watch/RunNow';
import { lapse, type TestSpan, type WatchStep } from '../watch/run-time';
import '@tangle-network/ui/styles/story-run.css';
import '../watch/watch.css';
import './real-run.css';

// The recorded run of /watch/prettier-bootstrap/, on the homepage. The terminal holds only what the record holds: the
// message we sent, the agent's commands, the line each one printed, and at the end the file before and after the fix
// (data/watch.ts reads them from run.json). It needs no file of its own, so the 2 MB screen recording loads only on the
// run's page. The page is sent with the finished run, whole, so it can be read without running anything; the clock starts
// it from the beginning once it is on screen, and never does for a reader who asked for less motion.

export default function RealRun({ agent, sandboxId, task, endMs, steps, tests, hourly, onBeforeMs, before, after, knownFailure }: {
  agent: AgentRef; sandboxId: string; task: string; endMs: number; steps: WatchStep[]; tests: TestSpan[]; hourly: number; onBeforeMs: number;
  /** The lines the bug broke, as Prettier printed them before and after the fix, and what the agent said of the one test that fails. */
  before: string; after: string; knownFailure: string;
}) {
  const time = useMemo(() => lapse(steps, endMs), [steps, endMs]);
  const { ref, clockMs, still } = useRunClock<HTMLDivElement>({ endMs: time.totalMs, holdMs: 9000 });
  const done = still || clockMs === 0 || clockMs >= time.totalMs, ms = done ? endMs : time.real(clockMs);
  const past = steps.filter((step, index) => index === 0 || step.atMs <= ms);
  const log = (
    <div className="wr-log" tabIndex={0} role="region" aria-label="What the agent ran and what came back"><div>
      <p>{task}</p>
      {past.map(({ atMs, log: { command, result, doneMs = atMs } }) => result && (
        <div key={atMs}><b>$ {command.split('\n')[0]}</b>{doneMs <= ms ? result : <i>Still running</i>}</div>
      ))}
      {done && <>
        <div data-was="broken"><b>Before the fix</b>{before}</div>
        <div data-was="fixed"><b>After the fix</b>{after}</div>
        <p>{knownFailure}</p>
        <div data-was="fixed"><b>The new test passes.</b></div>
      </>}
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
