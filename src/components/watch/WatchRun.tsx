import { lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react';
import { FileTabs } from '@tangle-network/ui/files';
import { CodeBlock } from '@tangle-network/ui/markdown';
import { Button, SegmentedControl, Slider } from '@tangle-network/ui/primitives';
import { TerminalStage, useRunClock, type AgentRef } from '@tangle-network/ui/story';
import { at, lapse, type TestSpan, type TestState, type WatchStep } from './run-time';
import './watch.css';

// One recorded run on one clock: the steps, the terminal, the files, the diff, the test and the money so far. It plays
// itself while it is on screen, as every recording on the site does. Picking a step or a moment holds the shared clock
// there (`atMs`), and "Follow the run" lets it go on from that moment. Where the recorded screen ran late or is missing, the
// same terminal frame shows the agent's own log instead, which is on time.

/** What the page reads from run.json: the agent's log, and the changed files before the run and whole at each moment. */
type RunEvent = { atMs: number; kind: string; label?: string; text?: string; durationMs?: number; result?: { output?: string } };
type RunRecord = { events: RunEvent[]; base: Record<string, string>; files: { atMs: number; contents: Record<string, string> }[] };
type Span = { from: number; to: number };
export interface WatchRunProps {
  agent: AgentRef; sandboxId: string; endMs: number;
  /** Where the recording and its record are served from. */
  files: string;
  steps: WatchStep[]; tests: TestSpan[];
  /** Where the recorded screen ran behind the agent, and where there is none. */
  late: Span[]; gap: Span;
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

function Files({ record, ms, diff, failed }: { record?: RunRecord; ms: number; diff: boolean; failed: boolean }) {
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

/** The agent's log up to a moment: what it said, each command and all that it printed. It stays at its last line. */
function Log({ record, step, ms }: { record?: RunRecord; step: WatchStep; ms: number }) {
  const events = record?.events.filter(event => event.atMs <= ms && ['call', 'message', 'thinking'].includes(event.kind)).slice(-6)
    ?? [{ atMs: step.atMs, kind: 'call', label: step.log.command, result: { output: step.log.result } } satisfies RunEvent];
  return <div className="wr-log" tabIndex={0} role="region" aria-label="The agent’s log"><div>
    {events.map(({ atMs, kind, label, text, durationMs = 0, result }) => {
      const done = atMs + durationMs <= ms;
      if (kind === 'message') return <p key={`${atMs}${kind}`}>{text}</p>;
      if (kind === 'thinking') return <p key={`${atMs}${kind}`}><i>{done ? `Thought for ${Math.max(1, Math.round(durationMs / 1000))} s` : 'Thinking'}</i></p>;
      return <div key={`${atMs}${kind}${label}`}><b>$ {label}</b>{'\n'}{done ? result?.output?.trimEnd() : <i>Still running</i>}</div>;
    })}
  </div></div>;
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
  const [record, setRecord] = useState<RunRecord>();
  const [failed, setFailed] = useState(false);
  // The reader asked for the recorded screen where it runs late.
  const [screen, setScreen] = useState(false);

  const hold = (to: number) => {
    if (held === undefined) setFrozen(clockMs);
    setHeld(Math.min(endMs, Math.max(0, to)));
  };
  const follow = () => {
    // A run held on its last moment starts again; anywhere else it goes on from there.
    setShift((held! >= endMs ? 0 : time.played(held!)) - frozen);
    setHeld(undefined);
  };
  const dark = ms > gap.from && ms < gap.to, behind = late.some(span => ms > span.from && ms <= span.to);
  const logged = dark || (behind && !screen);
  const needs = logged || view !== 'terminal';
  useEffect(() => {
    if (!needs || record) return;
    setFailed(false);
    fetch(`${files}run.json`).then(response => {
      if (!response.ok) throw new Error('Run record unavailable');
      return response.json();
    }).then(setRecord).catch(() => setFailed(true));
  }, [needs, record, files]);

  const current = Math.max(0, steps.findLastIndex(step => step.atMs <= ms));
  const test = tests.findLast(span => span.atMs <= ms)!.state;
  const spent = (ms + onBeforeMs) / 3_600_000 * hourly;
  const run = useMemo(() => ({
    id: 'run', agent, sandboxId, startMs: 0, endMs, outcome: 'passed' as const, result: 'Finished',
    terminal: { kind: 'cast' as const, src: `${files}terminal.cast` },
  }), [agent, sandboxId, endMs, files]);
  const { log } = steps[current];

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
        <SegmentedControl aria-label="Show" options={views} value={view} onValueChange={setView} size="md" />
        <p className="wr-speed">{held !== undefined ? 'Stopped where you picked' : still ? 'The end of the run' : 'Sped up. The clock shows the real time.'}</p>
        {held !== undefined && !still && <Button variant="outline" size="md" onClick={follow}>{held >= endMs ? 'Play again' : 'Follow the run'}</Button>}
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
          <div className="wr-note" data-late={dark || behind || undefined}>
            {dark ? <p>Our connection to its terminal dropped from {at(gap.from)} to {at(gap.to)}. The agent kept working. This is its own log.</p>
              : behind ? <>
                <p>{screen ? 'The screen we recorded runs up to 4 minutes late here.' : 'The screen we recorded runs up to 4 minutes late here, so this is the agent’s own log.'}</p>
                <Button variant="outline" size="md" onClick={() => setScreen(!screen)}>{screen ? 'Show the log' : 'Show the screen'}</Button>
              </> : <p data-step><span>{log.command}</span>{log.result && <b>{ms < log.doneMs! ? 'Still running' : log.result}</b>}</p>}
          </div>
          <div className="wr-view" data-shown={(view === 'terminal' && !logged) || undefined} inert={view !== 'terminal' || logged}>
            <TerminalStage runs={[run]} clockMs={ms} clock={false} sandbox={false} />
          </div>
          {view === 'terminal' && logged && <div className="wr-view" data-shown>
            <TerminalStage runs={[{ ...run, terminal: { kind: 'live', node: <Log record={record} step={steps[current]} ms={ms} /> } }]} clockMs={ms} clock={false} sandbox={false} />
          </div>}
          {view !== 'terminal' && <div className="wr-view wr-code" data-shown>
            <Files record={record} ms={view === 'diff' ? endMs : ms} diff={view === 'diff'} failed={failed} />
          </div>}
        </div>
      </div>
    </div>
  </>;
}
