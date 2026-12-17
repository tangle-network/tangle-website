import grid from './recordings/agent-grid.json';

// The home page's pinned showcase: one recorded run per tab, each cut into chapters.
//
// A chapter is a real moment in the recording: `atMs` is milliseconds into the cast, and the chapter runs until the next
// one starts (the last one until `endMs`). Scroll gives every chapter the same distance, so a run of any length drops in
// by adding a ShowcaseRun with its cast and its chapters; nothing else changes. Two minutes or four hours, the page
// reads the same data.
//
// The chapter times below were read off the casts (the first frame that shows each step): Claude Code and Codex from the
// 16 Dec 2026 run in public/recordings/agent-grid/ (scripts/recordings/record-agent-grid.md), OpenCode and Pi from
// public/recordings/showcase/.

export type Chapter = {
  /** Milliseconds into the recording where the chapter starts. Ascending. */
  atMs: number;
  /** What happens, in a few words. */
  title: string;
  /** One sentence for the caption. */
  note: string;
};

export type RunProof = {
  sandboxId: string;
  /** "Dec 16, 2026" */
  date: string;
  /** The agent's own version line, as it printed it. */
  agentVersion: string;
  /**
   * The Tangle CLI version that made the recording, when the recording carries one. The 16 Dec run's does not, so it is
   * left out rather than guessed.
   */
  cliVersion?: string;
};

export type ShowcaseRun = {
  id: string;
  /** The tab's label. */
  name: string;
  logo?: string;
  /** URL of an asciinema v2 recording. */
  cast: string;
  /** Where the replay ends, in ms: just after the agent printed its result, so no later screen noise shows. */
  endMs: number;
  chapters: Chapter[];
  proof: RunProof;
};

const day = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

// The 16 Dec run (agent-grid.json): Claude Code and Codex on the cron task. Each recording ends where its agent printed
// its result, not where the capture stopped, so nothing after the answer (a plugin prompt, a detach notice) is shown.
// The Tangle CLI version of that run was not recorded; only the agent's version is.
function fromGrid(id: string, endMs: number) {
  const entry = grid.harnesses.find((h) => h.id === id);
  if (!entry) throw new Error(`showcase: ${id} is not in agent-grid.json`);
  return {
    cast: `/recordings/agent-grid/${entry.cast}`,
    endMs,
    proof: { sandboxId: entry.sandboxId, date: day(grid.recordedAt), agentVersion: `${entry.name} ${entry.version.replace(/^codex-cli /, '')}` } satisfies RunProof,
  };
}

// OpenCode and Pi come from Sandbox's harness catalog (https://sandbox.tangle.tools/harnesses.json, captures of 18 Nov
// 2026 with Tangle CLI 0.23.29), pinned under public/recordings/showcase/ so the chapter times below keep matching the
// bytes. They answer a different, shorter task than the 16 Dec run, and their proof strip carries their own date.

export const showcaseRuns: ShowcaseRun[] = [
  {
    id: 'claude-code',
    name: 'Claude Code',
    logo: '/images/harness/claude-code.svg',
    // claude-code-2: its screen has no stray prompt at the end (claude-code-1 draws a plugin dialog from 0:20).
    ...fromGrid('claude-code-2', 24_800),
    chapters: [
      { atMs: 0, title: 'Start the run', note: 'One command gives Claude Code the task in a new sandbox.' },
      { atMs: 3_000, title: 'Claude Code opens', note: 'It starts inside the sandbox and takes the task.' },
      { atMs: 5_000, title: 'Reads the repository', note: 'It lists the files and reads the code and notes already there.' },
      { atMs: 19_900, title: 'Writes the code', note: 'It writes src/cron.js, runs npm test and reports that all 41 tests pass.' },
    ],
  },
  {
    id: 'codex',
    name: 'Codex',
    logo: '/images/harness/codex.png',
    ...fromGrid('codex-1', 46_100),
    chapters: [
      { atMs: 0, title: 'Start the run', note: 'The same command, with Codex as the agent.' },
      { atMs: 3_000, title: 'Codex opens', note: 'It starts inside its own sandbox and takes the same task.' },
      { atMs: 12_000, title: 'Reads the spec and the tests', note: 'It lists the files, then reads the spec and the tests.' },
      { atMs: 44_000, title: 'Writes the code', note: 'It writes src/cron.js and npm test passes 41 of 41.' },
    ],
  },
  {
    id: 'opencode',
    name: 'OpenCode',
    logo: '/images/harness/opencode.svg',
    cast: '/recordings/showcase/opencode.cast',
    endMs: 23_000,
    proof: { sandboxId: 'sandbox-23d49c665a9e', date: day('2026-11-18T01:21:50Z'), agentVersion: 'OpenCode 1.19.6', cliVersion: '0.23.29' },
    chapters: [
      { atMs: 0, title: 'Start the run', note: 'One command gives OpenCode the task in a new sandbox.' },
      { atMs: 13_000, title: 'OpenCode opens', note: 'It starts inside the sandbox and takes the task.' },
      { atMs: 18_000, title: 'Reads the repository', note: 'It lists the files, then reads README.md, package.json and src/index.js.' },
      { atMs: 20_000, title: 'Answers', note: 'It says what the repository does and that its test command is npm test.' },
    ],
  },
  {
    id: 'pi',
    name: 'Pi',
    logo: '/images/harness/pi.svg',
    cast: '/recordings/showcase/pi.cast',
    endMs: 8_000,
    proof: { sandboxId: 'sandbox-0fc77bbecd11', date: day('2026-11-18T01:30:12Z'), agentVersion: 'Pi 1.5.2', cliVersion: '0.23.29' },
    chapters: [
      { atMs: 0, title: 'Start the run', note: 'One command gives Pi the task in a new sandbox.' },
      { atMs: 2_000, title: 'Pi starts', note: 'The session opens inside the sandbox.' },
      { atMs: 4_000, title: 'Reads the files', note: 'It reads the API, worker, CLI and shared source files.' },
      { atMs: 5_300, title: 'Answers', note: 'It says what the repository does and that its test command is npm test.' },
    ],
  },
];

if (showcaseRuns.some((run) => run.chapters.some((chapter, i, all) => i > 0 && chapter.atMs <= all[i - 1].atMs))) {
  throw new Error('showcase: chapters must start in ascending order');
}

/** Where in a run the scroll position `p` (0 to 1) lands: the chapter, and the recording time inside it. */
export function runAt(run: Pick<ShowcaseRun, 'chapters' | 'endMs'>, p: number) {
  const count = run.chapters.length;
  if (!count) return { index: 0, ms: 0 };
  const position = Math.min(count, Math.max(0, p) * count);
  const index = Math.min(count - 1, Math.floor(position));
  const from = run.chapters[index].atMs;
  const to = run.chapters[index + 1]?.atMs ?? run.endMs;
  return { index, ms: from + (to - from) * (position - index) };
}

/** The chapter showing at a recording time. */
export function chapterAt(run: Pick<ShowcaseRun, 'chapters'>, ms: number) {
  let index = 0;
  run.chapters.forEach((chapter, i) => { if (chapter.atMs <= ms) index = i; });
  return index;
}

/** "0:19", or "1:02:03" past an hour. */
export function stamp(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}
