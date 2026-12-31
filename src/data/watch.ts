import { readFileSync } from 'node:fs';
import type { AgentRef } from '@tangle-network/ui/story';
import type { TestSpan, WatchStep } from '../components/watch/run-time';

// One recorded job for each /watch/<job>/ page. Every time, cost, file and result comes from the run's own record
// (public/recordings/watch/<job>/run.json, made by scripts/recordings/watch-job.py). The steps below name a recorded
// command, message or key press; their times are read from the record, never typed here.

type RecordedEvent = {
  atMs: number; kind: 'prompt' | 'thinking' | 'call' | 'message' | 'marker'; id?: number; text?: string; durationMs?: number;
  label?: string; result?: { status: string; output?: string; exitCode?: number };
};
export interface WatchRecord {
  recordedAt: string; ms: number; attempt: number; patch: string;
  agent: { id: string; name: string; version: string; plan: string; model: { id: string; name: string } };
  task: { text: string; repo: { url: string; ref: string }; input: { url: string } };
  sandbox: { id: string; cpuCores: number; memoryGB: number; diskGB: number; readyAt: string; lifetimeLimit: string; spendingLimitUsd: number };
  times: { waitedForPermissionMs: number };
  usage: { input: number; output: number; reasoning: number; cacheRead: number };
  bill: { computer: { billedSeconds: number; publicUsdPerHour: number; publicUsd: number; lines: { label: string; usd: number }[] }; model: { chargedByTangleUsd: number } };
  checks: { before: { tests: string }; after: { tests: string } };
  attempts: { run: number; result: string; ms: number; record: string }[];
  filesChanged: { path: string; added: number; removed: number }[];
  files: { atMs: number; patch: string; contents: Record<string, string> }[];
  events: RecordedEvent[];
}

const ORIGIN = 'https://tangle.tools';
const base = (job: string) => `/recordings/watch/${job}/`;
const readRecord = (job: string) => JSON.parse(readFileSync(`public${base(job)}run.json`, 'utf8')) as WatchRecord;

/** "34,751" and "1" from "1 failed, 5 skipped, 34751 passed, 34757 total". */
function counts(line: string) {
  const [failed, passed, total] = ['failed', 'passed', 'total'].map((word) => {
    const found = new RegExp(`(\\d+) ${word}`).exec(line);
    if (!found) throw new Error(`watch: no ${word} count in "${line}"`);
    return Number(found[1]);
  });
  return { failed, passed, total };
}

function readPrettierJob() {
  const job = 'prettier-bootstrap';
  const run = readRecord(job);
  const call = (id: number) => {
    const found = run.events.find((event) => event.kind === 'call' && event.id === id);
    if (!found) throw new Error(`watch: ${job} has no command ${id}`);
    return found;
  };
  const started = (id: number) => call(id).atMs;
  /** A command as the agent's log has it: when it finished and the line of its output the page quotes. The build stops
   *  when that command did not print it. */
  const printed = (id: number, says: string) => {
    const event = call(id);
    const line = event.result?.output?.split('\n').find((text) => text.includes(says));
    if (!line) throw new Error(`watch: command ${id} of ${job} did not print "${says}"`);
    return { command: event.label ?? '', result: line.trim(), doneMs: event.atMs + (event.durationMs ?? 0) };
  };
  const marker = (says: string) => {
    const found = run.events.find((event) => event.kind === 'marker' && event.text?.includes(says));
    if (!found) throw new Error(`watch: ${job} has no marker "${says}"`);
    return found.atMs;
  };
  const said = (says: string) => {
    const found = run.events.find((event) => event.kind === 'message' && event.text?.startsWith(says));
    if (!found) throw new Error(`watch: ${job} has no message "${says}"`);
    return found.atMs;
  };
  const longest = run.events.filter((event) => event.kind === 'thinking').reduce((a, b) => ((b.durationMs ?? 0) > (a.durationMs ?? 0) ? b : a));
  const before = counts(run.checks.before.tests), after = counts(run.checks.after.tests);
  const number = (n: number) => n.toLocaleString('en-US');

  const fails = printed(32, 'Tests:       1 failed, 1 total');
  const passes = printed(62, 'Tests:       1 passed, 1 total');
  const breaks = printed(84, 'Tests:       1 failed, 614 passed, 615 total');
  const mends = printed(88, 'Tests:       615 passed, 615 total');
  const tests: TestSpan[] = [
    { atMs: 0, state: 'none' }, { atMs: fails.doneMs, state: 'failing' }, { atMs: passes.doneMs, state: 'passing' },
    { atMs: breaks.doneMs, state: 'failing' }, { atMs: mends.doneMs, state: 'passing' },
  ];
  const lost = marker('connection lost'), back = marker('screen saved');

  const asks = printed(2, '@media only screen and (min-resolution: 192dpi)');
  const sees = printed(7, '// IE9-11 don\'t support dppx only screen');
  const refuses = printed(38, 'Error: expected "{"');
  const writes = printed(41, 'Wrote file successfully');
  const compiles = printed(48, 'CSS IDENTICAL');
  const twice = printed(57, 'exit=1');
  const all = printed(65, `${after.passed} passed`), again = printed(90, `${after.passed} passed`);
  const name = printed(91, 'config-invalid.js'), lint = printed(92, 'Issues found: 18 in 1 file');
  // The three times it ran every test, each from start to finish.
  const suites = [65, 90, 91].map((id) => call(id).durationMs ?? 0);
  const waited = Math.round(run.times.waitedForPermissionMs / 60_000);
  const summary = run.events.at(-1)?.text ?? '';
  const closing = summary.split('\n')[0];
  // The one failing test, in the agent's own words.
  const knownFailure = /the only failure is .+? also fails on the clean checkout/.exec(summary)?.[0].replaceAll('`', '');
  if (!knownFailure) throw new Error(`watch: the last message of ${job} does not name the failure it found`);
  const steps: WatchStep[] = [
    { atMs: run.events[0].atMs, title: 'It gets the job', detail: 'One message, sent once.', log: { command: 'No command yet, only our message.' } },
    { atMs: started(2), title: 'It asks to use a folder', detail: `It waits ${waited} minutes for us to press Allow.`, log: asks, brief: true },
    { atMs: sees.doneMs, title: 'It sees the bug', detail: 'Prettier moves half of the rule into a comment.', log: sees },
    { atMs: longest.atMs, title: 'It plans the fix', detail: `${Math.round((longest.durationMs ?? 0) / 60_000)} minutes of thinking, after reading how Prettier prints these rules.`, log: { command: 'No command here, only thinking.' } },
    { atMs: fails.doneMs, title: 'Its new test fails', detail: 'No expected result is saved yet, so any output would fail. This output still has the bug.', log: fails },
    { atMs: refuses.doneMs, title: 'Sass refuses the file', detail: 'The original compiles. The one Prettier formatted does not.', log: refuses },
    { atMs: started(41), title: 'It writes the fix', detail: 'Two files in Prettier’s media query code.', log: writes },
    { atMs: compiles.doneMs, title: 'The file compiles', detail: 'The CSS is the same before and after formatting.', log: compiles },
    { atMs: twice.doneMs, title: 'It finds its own mistake', detail: 'Formatting twice gives two answers. It fixes that too.', log: twice },
    { atMs: passes.doneMs, title: 'The new test passes', detail: 'It saves the fixed output as the expected result. The proof is our own check below.', log: passes },
    { atMs: started(65), title: `It runs all ${number(after.total)} tests`, detail: 'One fails. It fails without the fix as well.', log: all },
    { atMs: breaks.doneMs, title: 'It breaks the fix', detail: 'A change to please the linter does it. The new test catches it.', log: breaks },
    { atMs: mends.doneMs, title: 'It repairs the fix', detail: 'The new test passes again.', log: mends },
    { atMs: started(90), title: 'It runs every test again', detail: `${number(after.passed)} pass. The same one fails.`, log: again },
    { atMs: started(91), title: 'It runs them a third time', detail: `${Math.round(suites[2] / 60_000)} minutes, only to read the name of the test that fails.`, log: name },
    { atMs: lint.doneMs, title: 'The full lint fails', detail: 'Its own files pass. Our sandbox’s settings file does not.', log: lint },
    { atMs: run.ms, title: 'It explains what it did', detail: 'What was wrong, what it changed and what is left.', log: { command: closing } },
  ];

  const agent: AgentRef = {
    id: run.agent.id, name: run.agent.name, logo: '/images/harness/opencode.svg', version: run.agent.version, model: { name: run.agent.model.name },
  };

  /** The three lines the bug is about, cut from the recorded output of a command. */
  const rule = (id: number) => {
    const lines = call(id).result?.output?.split('\n') ?? [];
    const from = lines.findIndex((line) => line.includes('@media only screen and (min-resolution: 192dpi)'));
    const to = lines.findIndex((line, index) => index > from && line.includes('background-image'));
    if (from < 0 || to < 0) throw new Error(`watch: command ${id} of ${job} printed no media query`);
    return lines.slice(from, to + 1).map((line) => line.slice(2)).join('\n');
  };

  const attempt = run.attempts.find((one) => one.result === 'rejected');
  if (!attempt) throw new Error(`watch: ${job} has no rejected run`);
  const first = JSON.parse(readFileSync(`public${base(job)}${attempt.record}`, 'utf8')) as WatchRecord;
  const minutes = Math.floor(run.ms / 60_000), usd = `$${run.bill.computer.publicUsd.toFixed(2)}`;
  return {
    job, run, steps, tests, agent, before, after, minutes, usd,
    date: new Date(run.recordedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }),
    /** The price list moves after a run: what the same billed time costs at today's hourly price, when that differs. */
    sameToday: (hourly: number) => {
      const { billedSeconds, publicUsd } = run.bill.computer;
      const cost = billedSeconds / 3600 * hourly;
      if (Math.abs(cost - publicUsd) < 0.0005) return '';
      return `The same time costs $${cost.toFixed(4)} at today’s prices.`;
    },
    /** Where the recorded screen ran well behind the agent: by up to a minute before its long think, then by up to 3 min 47 s
     *  (written at 28:24, on screen at 32:11) until the connection dropped. Elsewhere it is 5 to 20 seconds behind. */
    late: [{ from: said('Now I understand the AST shape'), to: longest.atMs }, { from: said('Bug fully demonstrated'), to: lost }],
    gap: { from: lost, to: back },
    /** How long the computer had been on when the recording starts. */
    onBeforeMs: Date.parse(run.recordedAt) - Date.parse(run.sandbox.readyAt),
    knownFailure: `${knownFailure[0].toUpperCase()}${knownFailure.slice(1)}.`,
    waited, suiteMinutes: Math.round(suites.reduce((sum, ms) => sum + ms, 0) / 60_000),
    rejected: { minutes: Math.floor(first.ms / 60_000), usd: first.bill.computer.publicUsd },
    stillWrong: [
      'A comment with a comma in it still breaks the file, as it did before.',
      'A comment after a rule that uses #{...} is still lost.',
      'The new test covers Bootstrap’s case and no other.',
      'Prettier’s full lint command fails, though the files the agent wrote pass it. 18 of the errors are spelling errors in opencode.json, a settings file our sandbox puts in the project folder and hides from Git.',
      'The test that fails both times is our fault. Every Tangle sandbox adds a Node.js setting that this test trips over. It passes without the setting.',
    ],
    page: `${ORIGIN}/watch/${job}/`,
    files: base(job),
    title: `An agent fixed a Prettier bug in ${minutes} minutes for ${usd} of computer time`,
    description: `Watch a coding agent find and fix a real bug in Prettier on its own cloud computer. See the terminal, the files, the tests and the ${usd} bill.`,
    snippets: [
      { name: 'Bootstrap wrote', source: rule(2) },
      { name: 'Prettier made it', source: rule(7) },
      { name: 'With the fix', source: rule(47) },
    ],
    // A new sandbox opens empty, so the message a visitor copies starts by fetching the code this run began with.
    message: `Clone ${run.task.repo.url} at commit ${run.task.repo.ref} and work in that checkout. ${run.task.text}`,
  };
}

export const prettierJob = readPrettierJob();
