import { at, type TestSpan, type TestState, type WatchStep } from './run-time';

// Where a recorded run stands: its real clock, the step, the new test and the money so far. The run's own page and the
// homepage both show it. Styles: watch.css.

const TEST: Record<TestState, string> = { none: 'not written', failing: 'failing', passing: 'passing' };

export function RunNow({ ms, endMs, step, tests, hourly, onBeforeMs }: {
  ms: number; endMs: number; step: WatchStep; tests: TestSpan[];
  /** The computer's price for an hour, and how long it had been on when the recording starts. */
  hourly: number; onBeforeMs: number;
}) {
  const test = tests.findLast(span => span.atMs <= ms)!.state;
  return (
    <div className="wr-now">
      <p className="wr-clock"><b>{at(ms)}</b> of {at(endMs)}</p>
      <p className="wr-said"><b>{step.title}.</b> {step.detail}</p>
      <p className="wr-test" data-state={test}><i aria-hidden="true" />New test: {TEST[test]}</p>
      <p className="wr-spent"><b>${((ms + onBeforeMs) / 3_600_000 * hourly).toFixed(2)}</b>{ms < endMs && <span> so far</span>}</p>
    </div>
  );
}

/** What the new test did over the whole run, as one strip. */
export function TestStrip({ tests, endMs }: { tests: TestSpan[]; endMs: number }) {
  return (
    <div className="wr-tests" role="img" aria-label={`The new test: ${tests.map(span => `${TEST[span.state]} from ${at(span.atMs)}`).join(', ')}.`}>
      {tests.map((span, index) => <i key={span.atMs} data-state={span.state} style={{ flexGrow: (tests[index + 1]?.atMs ?? endMs) - span.atMs }} />)}
    </div>
  );
}
