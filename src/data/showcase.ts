import grid from './recordings/agent-grid.json';

// The home page's pinned showcase: one recorded run per tab, each cut into chapters.
//
// A chapter is a real moment in the recording: `atMs` is milliseconds into the cast, and the chapter runs until the next
// one starts (the last one until `endMs`). Scroll gives every chapter the same distance, so a run of any length drops in
// by adding a ShowcaseRun with its cast and its chapters; nothing else changes. Two minutes or four hours, the page
// reads the same data.
//
// The chapter times below were read off the casts in public/recordings/agent-grid/ (the first frame that shows each
// step), from the 16 Dec 2026 run described in scripts/recordings/record-agent-grid.md.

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
   * The Tangle CLI version that made the recording. The 16 Dec run did not record one, so it is left out rather than
   * guessed; set it when a recording carries it.
   */
  cliVersion?: string;
};

export type ShowcaseRun = {
  id: string;
  /** The tab's label. */
  name: string;
  logo?: string;
  /** URL of an asciinema v2 recording. `null` when no recording exists yet. */
  cast: string | null;
  /** Where the last chapter ends, in ms. At least the cast's last output. */
  endMs: number;
  chapters: Chapter[];
  proof: RunProof | null;
  /** Shown in the frame when there is no recording. */
  empty?: string;
};

const day = new Date(grid.recordedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

function recorded(id: string) {
  const entry = grid.harnesses.find((h) => h.id === id);
  if (!entry) throw new Error(`showcase: ${id} is not in agent-grid.json`);
  return {
    cast: `/recordings/agent-grid/${entry.cast}`,
    endMs: entry.durationMs,
    proof: { sandboxId: entry.sandboxId, date: day, agentVersion: `${entry.name} ${entry.version.replace(/^codex-cli /, '')}` } satisfies RunProof,
  };
}

const claude = recorded('claude-code-1');
const codex = recorded('codex-1');

export const showcaseRuns: ShowcaseRun[] = [
  {
    id: 'claude-code',
    name: 'Claude Code',
    logo: '/images/harness/claude-code.svg',
    ...claude,
    chapters: [
      { atMs: 0, title: 'Start the run', note: 'One command gives Claude Code the task in a new sandbox.' },
      { atMs: 3_000, title: 'Claude Code opens', note: 'It starts inside the sandbox and takes the task.' },
      { atMs: 19_000, title: 'Reads the spec, writes the code', note: 'It reads SPEC.md, then writes src/cron.js and runs the tests.' },
      { atMs: 25_000, title: 'All 41 tests pass', note: 'npm test passes 41 of 41 and the agent stops.' },
    ],
  },
  {
    id: 'codex',
    name: 'Codex',
    logo: '/images/harness/codex.png',
    ...codex,
    chapters: [
      { atMs: 0, title: 'Start the run', note: 'The same command, with Codex as the agent.' },
      { atMs: 3_000, title: 'Codex opens', note: 'It starts inside its own sandbox and takes the same task.' },
      { atMs: 12_000, title: 'Reads the spec and the tests', note: 'It lists the files, then reads the spec and the tests.' },
      { atMs: 44_000, title: 'Writes the code, 41 tests pass', note: 'It writes src/cron.js and npm test passes 41 of 41.' },
    ],
  },
  {
    id: 'opencode',
    name: 'OpenCode',
    logo: '/images/harness/opencode.svg',
    cast: null,
    endMs: 0,
    chapters: [],
    proof: null,
    empty: 'There is no recording of OpenCode yet.',
  },
  {
    id: 'own',
    name: 'Your own agent',
    cast: null,
    endMs: 0,
    chapters: [],
    proof: null,
    empty: 'There is no recording of your own agent yet.',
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
