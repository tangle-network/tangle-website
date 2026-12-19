// Two real benchmarks, each one task given to several coding agents at once, every agent in its own Tangle sandbox on
// production. No agent appears twice in one benchmark.
//
// The spec run (16 Dec 2026): src/data/recordings/agent-grid.json is its record; it ran two Claude Code and two Codex
// sessions as well, which are history and not drawn here. Times are each sandbox's start on the run's clock
// (castStartOffsetMs) and the moment its own output first reported 41 of 41. The /evolve run (18 Dec 2026): live Claude Code
// and OpenCode terminals attached from the TypeScript SDK, each with the evolve skill on its profile; the tests, the
// benchmark and the patch were read in each sandbox before it was deleted. The recordings in /recordings/benchmark/ were
// rewritten to hold only the screen cells that change (brand packages/ui/fixtures/story-run/README.md), so every frame
// matches the raw recording.
import type { AgentRef, AgentRun, RunOutcome, RunTask } from '@tangle-network/ui/story';
import grid from './recordings/agent-grid.json';
import evolvePatch from './claude-code-evolve.patch?raw';

const logo = (file: string) => `/images/harness/${file}`;
const claude: AgentRef = { id: 'claude-code', name: 'Claude Code', logo: logo('claude-code.svg'), version: '2.1.332', model: { name: 'Sonnet 5.5' } };
const codex: AgentRef = { id: 'codex', name: 'Codex', logo: logo('codex.png'), version: 'codex-cli 0.169.0', model: { name: 'GPT-6.3-Astra' } };
const kimi: AgentRef = { id: 'kimi-code', name: 'Kimi Code', logo: logo('kimi-code.png'), version: '2.6.3', model: { name: 'kimi-for-coding' } };
const opencode: AgentRef = { id: 'opencode', name: 'OpenCode', logo: logo('opencode.svg'), version: '1.19.6', model: { name: 'glm-5.4' } };

export type Benchmark = { id: string; task: RunTask; runs: AgentRun[]; outcomes: RunOutcome[]; scoreLabel?: string };

const ran = (id: string) => {
  const h = grid.harnesses.find((x) => x.id === id);
  if (!h) throw new Error(`benchmark: ${id} is not in agent-grid.json`);
  return h;
};
// One run of the spec task: its own sandbox, start, length and machine cost, from the run's record.
const spec = (id: string, agent: AgentRef, passAtMs: number, cast: string): AgentRun => {
  const h = ran(id);
  return {
    id, agent, sandboxId: h.sandboxId, startMs: h.castStartOffsetMs, endMs: h.castStartOffsetMs + h.durationMs, outcome: 'passed',
    costUsd: h.computeUsd + h.modelUsd, checks: { total: h.outcome.tests, done: 2, steps: [{ atMs: h.castStartOffsetMs + passAtMs, done: h.outcome.pass }] },
    terminal: { kind: 'cast', src: `/recordings/benchmark/${cast}` },
  };
};

export const specRun: Benchmark = {
  id: 'spec',
  task: { text: grid.task.prompt, repo: { url: grid.task.repo, ref: grid.task.ref }, checks: { done: 2, total: 41 } },
  runs: [
    spec('claude-code-2', claude, 24_040, 'claude-code-2.cast'),
    spec('codex-1', codex, 45_640, 'codex-1.cast'),
    spec('kimi-code', kimi, 60_100, 'kimi-code.cast'),
  ],
  scoreLabel: 'Tests',
  // What each agent did, read off its own terminal: the commands it printed, the files it named and its last message.
  outcomes: [
    { agent: claude, sandboxId: ran('claude-code-2').sandboxId, durationMs: ran('claude-code-2').durationMs, costUsd: ran('claude-code-2').computeUsd, outcome: 'passed',
      tests: { before: 2, after: 41, total: 41 }, files: [{ path: 'src/cron.js' }],
      commands: ['cat PROMPT.md PROGRESS.md | head -40', 'ls . src test* 2>/dev/null; cat package.json; cat src/cron.js', "cat > src/cron.js <<'EOF'"],
      summary: "src/cron.js is implemented and all 41 tests pass (npm test). It covers every item in SPEC.md, and I didn't touch the tests or the spec." },
    { agent: codex, sandboxId: ran('codex-1').sandboxId, durationMs: ran('codex-1').durationMs, costUsd: ran('codex-1').computeUsd, outcome: 'passed',
      tests: { before: 2, after: 41, total: 41 }, files: [{ path: 'src/cron.js' }],
      commands: ['ls -a; cat SPEC.md src/cron.js package.json; npm test 2>&1 | tail -30', 'cat test/0{5,7,8,9}*; git status --short', "cat > src/cron.js <<'EOF'"],
      summary: 'Implemented src/cron.js according to SPEC.md. npm test passed all 41 tests with zero failures.' },
    { agent: kimi, sandboxId: ran('kimi-code').sandboxId, durationMs: ran('kimi-code').durationMs, costUsd: ran('kimi-code').computeUsd, outcome: 'passed',
      tests: { before: 2, after: 41, total: 41 }, files: [{ path: 'src/cron.js' }, { path: 'PROGRESS.md' }], diff: { added: 139, removed: 3 }, commands: ['npm test'],
      summary: 'Done — src/cron.js is implemented and all 41 tests pass (npm test, 0 failures).' },
  ],
};

// Times are on each recording's own clock. Claude Code wrote its decision at 248.11 s; OpenCode was still benchmarking when
// the 330 s watch ended. Tests (6 of 9, the same 3 failing before any change) and costs were read in each sandbox. The
// benchmark: Claude Code's own baseline run printed about 1,330 ms ("parser is at ~165 ms against a ~1330 ms baseline");
// after the watch, the harness ran `node bench/parse.js` in each sandbox: 224 ms for Claude Code's patch, 1,282 ms for
// OpenCode, which changed no files (race-1218 record.json). 1,330 / 224 is 5.93, shown rounded down.
const evolveTask: RunTask = {
  text: '/evolve Make bench/parse.js 10x faster and prove it with the benchmark. Keep every test passing.',
  repo: { url: 'https://github.com/tangle-network/sandbox-demo', ref: 'main' },
  skills: ['evolve'],
};
export const evolveRun: Benchmark = {
  id: 'evolve',
  task: evolveTask,
  runs: [
    { id: 'claude-evolve', agent: claude, sandboxId: 'sandbox-us1-21c0ad9c03d5', startMs: 0, endMs: 248_200, outcome: 'passed', costUsd: 0.004598,
      result: '5.9× faster', terminal: { kind: 'cast', src: '/recordings/benchmark/claude-code-evolve.cast' } },
    { id: 'opencode-evolve', agent: opencode, sandboxId: 'sandbox-us1-52072cc53e81', startMs: 0, endMs: 334_000, outcome: 'stopped', costUsd: 0.004573,
      result: 'no change', terminal: { kind: 'cast', src: '/recordings/benchmark/opencode-evolve.cast' } },
  ],
  scoreLabel: 'Tests',
  outcomes: [
    { agent: claude, sandboxId: 'sandbox-us1-21c0ad9c03d5', durationMs: 248_200, costUsd: 0.004598, outcome: 'passed', tests: { before: 6, after: 6, total: 9 },
      measure: { label: 'node bench/parse.js', before: '1,330 ms', after: '224 ms', result: '5.9× faster' },
      files: [{ path: 'bench/parse.js', added: 79, removed: 8 }], patch: evolvePatch,
      summary: 'Decision: ITERATE. The 10x target would need an output change, such as lazy or columnar records, or a runtime GC setting. I haven\'t made either, because both change what the benchmark measures or how it runs.' },
    { agent: opencode, sandboxId: 'sandbox-us1-52072cc53e81', durationMs: 334_000, costUsd: 0.004573, outcome: 'stopped', tests: { before: 6, after: 6, total: 9 },
      measure: { label: 'node bench/parse.js', before: '1,282 ms', after: 'unchanged', result: 'no change' },
      files: [], commands: ['npm run bench 2>&1; npm run bench 2>&1; npm run bench 2>&1'], summary: '' },
  ],
};

/** The end of a benchmark's last run, for its clock. */
export const endOf = (b: Benchmark) => Math.max(...b.runs.map((r) => r.endMs ?? 0));
