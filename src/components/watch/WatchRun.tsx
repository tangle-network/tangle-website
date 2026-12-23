import { lazy, Suspense, useMemo, useState, type ReactNode } from 'react';
import { FileTabs } from '@tangle-network/ui/files';
import { CodeBlock } from '@tangle-network/ui/markdown';
import { Button, SegmentedControl, Slider } from '@tangle-network/ui/primitives';
import { TerminalStage, useRunClock, type AgentRef } from '@tangle-network/ui/story';
import { at, lapse, type TestSpan, type TestState, type WatchStep } from './run-time';
import './watch.css';

// One recorded run on one clock: the steps, the terminal, the files, the diff, the test and the money so far. It plays
// itself while it is on screen, as every recording on the site does. Picking a step or a moment holds the shared clock
// there (`atMs`), and "Follow the run" lets it go on from that moment.

/** What the page reads from run.json: the changed files before the run, and whole at each recorded moment. */
type RunFiles = { base: Record<string, string>; files: { atMs: number; contents: Record<string, string> }[] };
export interface WatchRunProps {
  agent: AgentRef; sandboxId: string; endMs: number;
  /** Where the recording and its record are served from. */
  files: string;
  steps: WatchStep[]; tests: TestSpan[];
  /** Where the recorded screen ran behind the agent, and where there is none. */
  late: { from: number; to: number }; gap: { from: number; to: number };
  /** The computer's price for an hour, and how long it had been on when the recording starts. */
  hourly: number; onBeforeMs: number;
  /** The page's opening words. */
  children?: ReactNode;
  receipt?: ReactNode;
}

const DiffView = lazy(() => import('@tangle-network/sandbox-ui/workbench').then(workbench => ({ default: workbench.DiffView })));
const HOLD_MS = 6000;
const TEST: Record<TestState, string> = { none: 'not written', failing: 'failing', passing: 'passing' };
const views = [{ value: 'terminal', label: 'Terminal' }, { value: 'files', label: 'Files' }, { value: 'diff', label: 'Final diff' }];

function Files({ record, ms, diff, failed }: { record?: RunFiles; ms: number; diff: boolean; failed: boolean }) {
  const [picked, setPicked] = useState<string>();
  const state = record?.files.findLast(entry => entry.atMs <= ms);
  const paths = Object.keys(state?.contents ?? {});
  const path = picked && paths.includes(picked) ? picked : paths[0];
  if (!record || !state || !path) return <p className="wr-empty" role="status">{failed ? 'The files could not load.' : record ? 'No files changed yet.' : 'Loading the files'}</p>;
  return <>
    <FileTabs label="Changed files" tabs={paths.map(id => ({ id, path: id, name: id.split('/').at(-1)! }))} activeId={path} onSelect={setPicked} />
    {diff ? <Suspense fallback={<p className="wr-empty" role="status">Loading the diff</p>}>
      <DiffView filename={path} baseline={record.base[path] ?? ''} current={state.contents[path]} defaultWrap={false} themeType="light" />
    </Suspense> : <CodeBlock code={state.contents[path]} language={path.endsWith('.scss') ? 'scss' : 'javascript'} filename={path} showLineNumbers tabIndex={0} />}
  </>;
}

export default function WatchRun({ agent, sandboxId, endMs, files, steps, tests, late, gap, hourly, onBeforeMs, children, receipt }: WatchRunProps) {
  const time = useMemo(() => lapse(steps, endMs), [steps, endMs]);
  const loop = time.totalMs + HOLD_MS;
  const [held, setHeld] = useState<number>();
  // Where the shared clock stood when the reader took over, and how far their moment was from it.
  const [frozen, setFrozen] = useState(0);
  const [shift, setShift] = useState(0);
  const { ref, clockMs, still } = useRunClock<HTMLDivElement>({ endMs: loop, holdMs: 0, atMs: held === undefined ? undefined : frozen });
  const ms = held ?? (still ? endMs : time.real(((clockMs + shift) % loop + loop) % loop));
  const [view, setView] = useState('terminal');
  const [record, setRecord] = useState<RunFiles>();
  const [failed, setFailed] = useState(false);

  const hold = (to: number) => {
    if (held === undefined) setFrozen(clockMs);
    setHeld(Math.min(endMs, Math.max(0, to)));
  };
  const follow = () => {
    // A run held on its last moment starts again; anywhere else it goes on from there.
    setShift((held! >= endMs ? 0 : time.played(held!)) - frozen);
    setHeld(undefined);
  };
  const open = (next: string) => {
    setView(next);
    if (next === 'terminal' || record) return;
    setFailed(false);
    fetch(`${files}run.json`).then(response => {
      if (!response.ok) throw new Error('Run record unavailable');
      return response.json();
    }).then(setRecord).catch(() => setFailed(true));
  };

  const current = Math.max(0, steps.findLastIndex(step => step.atMs <= ms));
  const test = tests.findLast(span => span.atMs <= ms)!.state;
  const spent = (ms + onBeforeMs) / 3_600_000 * hourly;
  const run = useMemo(() => ({
    id: 'run', agent, sandboxId, startMs: 0, endMs, outcome: 'passed' as const, result: 'Finished',
    terminal: { kind: 'cast' as const, src: `${files}terminal.cast` },
  }), [agent, sandboxId, endMs, files]);
  const { log } = steps[current];
  const dark = ms > gap.from && ms < gap.to, behind = ms > late.from && ms <= late.to;

  return <>
    <div className="wr-top site-wrap">
      <div className="wr-words">{children}</div>
      <div className="wr-receipt">{receipt}</div>
    </div>
    <div className="wr site-wrap" ref={ref} role="group" aria-label="The recorded run">
      <div className="wr-now">
        <p className="wr-clock"><b>{at(ms)}</b> of {at(endMs)}</p>
        <p className="wr-said"><b>{steps[current].title}.</b> {steps[current].detail}</p>
        <p className="wr-test" data-state={test}><i aria-hidden="true" />New test: {TEST[test]}</p>
        <p className="wr-spent"><b>${spent.toFixed(2)}</b> so far</p>
      </div>
      <div className="wr-line">
        <div className="wr-tests" role="img" aria-label={`The new test: ${tests.map(span => `${TEST[span.state]} from ${at(span.atMs)}`).join(', ')}.`}>
          {tests.map((span, index) => <i key={span.atMs} data-state={span.state} style={{ flexGrow: (tests[index + 1]?.atMs ?? endMs) - span.atMs }} />)}
        </div>
        <Slider aria-label="Moment of the run" min={0} max={endMs} step={10_000} value={[ms]} onValueChange={([next]) => hold(next > endMs - 10_000 ? endMs : next)}
          marks={[0, 1, 2, 3, 4, 5].map(tens => ({ value: tens * 600_000, label: tens ? `${tens * 10} min` : '0' }))} formatValue={at} />
      </div>
      <div className="wr-bar">
        <SegmentedControl aria-label="Show" options={views} value={view} onValueChange={open} size="md" />
        <p className="wr-speed">{held !== undefined ? 'Stopped where you picked' : still ? 'The end of the run' : 'Sped up. The clock shows the real time.'}</p>
        {held !== undefined && !still && <Button variant="outline" size="md" onClick={follow}>Follow the run</Button>}
      </div>
      <div className="wr-body">
        <ol className="wr-steps" aria-label="Steps">
          {steps.map((step, index) => <li key={step.atMs}>
            <Button variant="ghost" size="md" aria-pressed={index === current} data-past={index < current || undefined}
              onClick={() => hold(Math.min(step.atMs + 1500, (steps[index + 1]?.atMs ?? endMs + 1) - 1))}>
              <time>{at(step.atMs)}</time><b>{step.title}</b><span className="sr-only">{step.detail}</span>
            </Button>
          </li>)}
        </ol>
        <div className="wr-stage">
          <dl className="wr-log" aria-label="From the agent’s log">
            <div><dt>Agent’s log</dt><dd>{log.command}</dd></div>
            <div><dt>Printed</dt><dd>{!log.result ? 'Nothing' : ms < log.doneMs! ? 'Still running' : log.result}</dd></div>
          </dl>
          <div className="wr-view" data-shown={view === 'terminal' || undefined} inert={view !== 'terminal'}>
            <TerminalStage runs={[run]} clockMs={ms} clock={false} sandbox={false} />
            {dark && <p className="wr-gap">Our connection to the terminal dropped from {at(gap.from)} to {at(gap.to)}. The agent kept working. The steps, the files and the lines above come from its log.</p>}
            {behind && <p className="wr-gap">The screen we recorded runs up to 3 minutes late here. The lines above come from the agent’s log and are on time.</p>}
          </div>
          {view !== 'terminal' && <div className="wr-view wr-code" data-shown>
            <Files record={record} ms={view === 'diff' ? endMs : ms} diff={view === 'diff'} failed={failed} />
          </div>}
        </div>
      </div>
    </div>
  </>;
}
