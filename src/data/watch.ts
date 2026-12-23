import { readFileSync } from 'node:fs';
import type { RunOutcome } from '@tangle-network/ui/story';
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
  bill: { computer: { billedSeconds: number; publicUsdPerHour: number; publicUsd: number; lines: { label: string; usd: number }[] }; model: { chargedByTangleUsd: number } };
  checks: { before: { tests: string }; after: { tests: string } };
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
  /** When a command finished, after checking that its recorded output says what the page says it did. */
  const finished = (id: number, says: string) => {
    const event = call(id);
    if (!event.result?.output?.includes(says)) throw new Error(`watch: command ${id} of ${job} did not print "${says}"`);
    return event.atMs + (event.durationMs ?? 0);
  };
  const marker = (says: string) => {
    const found = run.events.find((event) => event.kind === 'marker' && event.text?.includes(says));
    if (!found) throw new Error(`watch: ${job} has no marker "${says}"`);
    return found.atMs;
  };
  const longest = run.events.filter((event) => event.kind === 'thinking').reduce((a, b) => ((b.durationMs ?? 0) > (a.durationMs ?? 0) ? b : a));
  const before = counts(run.checks.before.tests), after = counts(run.checks.after.tests);
  const number = (n: number) => n.toLocaleString('en-US');

  const fails = finished(32, 'Tests:       1 failed, 1 total');
  const passes = finished(62, 'Tests:       1 passed, 1 total');
  const breaks = finished(84, 'Tests:       1 failed, 614 passed, 615 total');
  const mends = finished(88, 'Tests:       615 passed, 615 total');
  const tests: TestSpan[] = [
    { atMs: 0, state: 'none' }, { atMs: fails, state: 'failing' }, { atMs: passes, state: 'passing' },
    { atMs: breaks, state: 'failing' }, { atMs: mends, state: 'passing' },
  ];
  const lost = marker('connection lost'), back = marker('screen saved');

  const steps: WatchStep[] = [
    { atMs: run.events[0].atMs, title: 'It gets the job', detail: 'One message, sent once.' },
    { atMs: started(2), title: 'It asks to use a folder', detail: `It waits ${Math.round(run.times.waitedForPermissionMs / 60_000)} minutes for us to press Allow.` },
    { atMs: finished(7, '// IE9-11 don\'t support dppx only screen'), title: 'It sees the bug', detail: 'Prettier moves half of the rule into a comment.' },
    { atMs: longest.atMs, title: 'It plans the fix', detail: `${Math.floor((longest.durationMs ?? 0) / 60_000)} minutes of thinking, after reading how Prettier prints these rules.` },
    { atMs: fails, title: 'Its new test fails', detail: 'It should. The bug is still there.' },
    { atMs: finished(38, 'Error: expected "{"'), title: 'Sass refuses the file', detail: 'The original compiles. The one Prettier formatted does not.' },
    { atMs: started(41), title: 'It writes the fix', detail: 'Two files in Prettier’s media query code.' },
    { atMs: finished(48, 'CSS IDENTICAL'), title: 'The file compiles', detail: 'The CSS is the same before and after formatting.' },
    { atMs: finished(57, 'exit=1'), title: 'It finds its own mistake', detail: 'Formatting twice gives two answers. It fixes that too.' },
    { atMs: passes, title: 'The new test passes', detail: 'It saves the correct output as the expected result.' },
    { atMs: started(65), title: `It runs all ${number(after.total)} tests`, detail: 'One fails. It fails without the fix as well.' },
    { atMs: breaks, title: 'It breaks the fix', detail: 'A change to please the linter does it. The new test catches it.' },
    { atMs: mends, title: 'It repairs the fix', detail: 'The new test passes again.' },
    { atMs: started(90), title: 'It runs every test again', detail: `${number(after.passed)} pass. The same one fails.` },
    { atMs: run.ms, title: 'It explains what it did', detail: 'What was wrong, what it changed and what is left.' },
  ];

  const last = run.events.at(-1)?.text ?? '';
  const quote = (text: string) => {
    if (!last.includes(text)) throw new Error(`watch: the agent of ${job} did not write "${text}"`);
    return text;
  };
  const outcome: RunOutcome = {
    agent: { id: run.agent.id, name: run.agent.name, logo: '/images/harness/opencode.svg', version: run.agent.version, model: { name: run.agent.model.name } },
    sandboxId: run.sandbox.id, durationMs: run.ms, costUsd: run.bill.computer.publicUsd, outcome: 'passed',
    tests: { before: before.passed, after: after.passed, total: after.total }, files: run.filesChanged, patch: run.patch,
    summary: quote('Since a `//` comment runs to end of line, it swallowed the rest of the query — Sass then fails with `Error: expected "{"`, producing un-compilable output'),
  };

  /** The three lines the bug is about, cut from the recorded output of a command. */
  const rule = (id: number) => {
    const lines = call(id).result?.output?.split('\n') ?? [];
    const from = lines.findIndex((line) => line.includes('@media only screen and (min-resolution: 192dpi)'));
    const to = lines.findIndex((line, index) => index > from && line.includes('background-image'));
    if (from < 0 || to < 0) throw new Error(`watch: command ${id} of ${job} printed no media query`);
    return lines.slice(from, to + 1).map((line) => line.slice(2)).join('\n');
  };

  const minutes = Math.floor(run.ms / 60_000), usd = `$${run.bill.computer.publicUsd.toFixed(2)}`;
  return {
    job, run, steps, tests, outcome, before, after, minutes, usd,
    gap: { from: lost, to: back },
    stillWrong: [
      'A comment with a comma in it still breaks the file, as it did before.',
      'A comment after a rule that uses #{...} is still lost.',
      'The new test covers Bootstrap’s case and no other.',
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
    // New sandbox opens empty, so the prompt a visitor takes with them starts by fetching the code this run began with.
    start: { harness: run.agent.id, prompt: `Clone ${run.task.repo.url} at commit ${run.task.repo.ref} and work in that checkout. ${run.task.text}` },
  };
}

export const prettierJob = readPrettierJob();
