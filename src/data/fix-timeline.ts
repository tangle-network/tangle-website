import fixRecord from './runs/sandboxes/fix-a-test.json';

// "Fix a failing build" as a strip of its recorded run: where its seconds went, with each test run's result. Every bar is
// a span from src/data/runs/sandboxes/fix-a-test.json (scripts/record-examples.mts).
type Event = { atMs: number; kind: string; name?: string; durationMs?: number; result?: any; data?: any };
const clockS = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
const counts = (text: string) => ({ tests: Number(/^# tests (\d+)$/m.exec(text)?.[1]), pass: Number(/^# pass (\d+)$/m.exec(text)?.[1]) });
// Fix a failing build: where its seconds went, with each test run's result.
const fix = fixRecord.events as Event[];
const fixCalls = fix.filter(e => e.kind === 'call');
const span = (c: Event) => ({ start: c.atMs, end: c.atMs + (c.durationMs ?? 0) });
const tools = fix.filter(e => e.kind === 'stream' && e.data?.part?.type === 'tool' && e.data.part.state?.status === 'completed');
const started = new Map(fix.filter(e => e.kind === 'stream' && e.data?.part?.type === 'tool' && e.data.part.state?.status === 'running').map(e => [e.data.part.id, e.atMs]));
const toolSpans = (kinds: RegExp) => tools.filter(e => kinds.test(e.data.part.tool) && !/npm test/.test(e.data.part.state.input?.command ?? ''))
  .map(e => ({ start: started.get(e.data.part.id) ?? e.atMs, end: e.atMs }));
const testRuns = tools.filter(e => /npm test/.test(e.data.part.state.input?.command ?? ''));
const verdict = (output: string) => /^not ok \d+/m.test(output) ? 'fail' : /^# pass (\d+)$/m.test(output) && /^# fail 0$/m.test(output) ? 'pass' : 'unknown';
const passLine = (output: string) => { const c = counts(output); return c.tests ? `${c.pass} of ${c.tests} pass` : 'tests fail'; };
const [fixCreate, fixPrompt] = fixCalls;
const rerun = fixCalls.find(c => c.name === 'exec' && /^# tests \d+$/m.test(c.result?.stdout ?? ''))!;
const fixEnd = Math.max(...fix.map(e => e.atMs + (e.durationMs ?? 0)));
// The charts library's timeline is built for hour-long runs and leaves out span labels at this scale, so this strip is
// drawn here: one row per kind of work, every bar a recorded span, test runs coloured by their recorded output.
type Bar = { start: number; end: number; tone?: 'fail' | 'pass'; label?: string };
const rows: [string, Bar[]][] = [
  ['Sandbox starts', [span(fixCreate)]],
  ['Agent reads and searches', toolSpans(/^(Read|Grep|Glob|Bash)$/)],
  ['Agent edits files', toolSpans(/^(Edit|Write|MultiEdit)$/)],
  ['Agent runs npm test', testRuns.map(e => {
    const output = String(e.data.part.state.output), fails = verdict(output) === 'fail';
    return { start: started.get(e.data.part.id) ?? e.atMs, end: e.atMs, tone: fails ? 'fail' as const : 'pass' as const, label: fails ? 'fails' : passLine(output) };
  })],
  ['Your script reruns tests', [{ ...span(rerun), tone: rerun.result.exitCode === 0 ? 'pass' as const : 'fail' as const, label: passLine(rerun.result.stdout) }]],
];
const escape = (text: string) => text.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export function renderFix() {
  const W = 960, left = 190, right = 80, rowH = 30, top = 8, x = (ms: number) => left + (W - left - right) * ms / fixEnd;
  const H = top + rows.length * rowH + 28;
  const ticks = Array.from({ length: Math.floor(fixEnd / 5000) + 1 }, (_, i) => i * 5000);
  const body = rows.map(([label, bars], i) => {
    const y = top + i * rowH;
    // A label that would run into the next bar on its row is left to the bar's tooltip.
    const room = (bar: Bar) => !bars.some(other => other.start > bar.end && x(other.start) - x(bar.end) < 60);
    return `<text x="0" y="${y + 19}" class="fx-label">${escape(label)}</text>` + bars.map(bar => {
      const w = Math.max(2, x(bar.end) - x(bar.start));
      return `<rect x="${x(bar.start).toFixed(1)}" y="${y + 7}" width="${w.toFixed(1)}" height="16" rx="3" class="fx-bar${bar.tone ? ` fx-${bar.tone}` : ''}"><title>${escape(label)}: ${clockS(bar.start)} to ${clockS(bar.end)}${bar.label ? `, ${escape(bar.label)}` : ''}</title></rect>`
        + (bar.label && room(bar) ? `<text x="${(x(bar.end) + 6).toFixed(1)}" y="${y + 19}" class="fx-note fx-${bar.tone}">${escape(bar.label)}</text>` : '');
    }).join('');
  }).join('');
  const axis = ticks.map(t => `<line x1="${x(t)}" x2="${x(t)}" y1="${top}" y2="${H - 22}" class="fx-grid"/><text x="${x(t)}" y="${H - 6}" class="fx-tick">${t / 1000} s</text>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${escape(`The recorded ${Math.round(fixEnd / 1000)}-second run: the agent's test runs fail, then pass ${passLine(rerun.result.stdout)}; the script's own rerun passes.`)}">${axis}${body}</svg>`;
}
