// The coding agents that run on Tangle, and the recordings the home page replays for them.
//
// The list and its count come from Sandbox's harness registry, served at HARNESSES_URL, so the heading's number is the
// registry's and moves with it. Only an agent whose capture in that registry ran (`capture.ok`) is listed: an agent whose
// sandbox failed to start is left out, never drawn with something else in its place. A recording is a real session in a
// Tangle sandbox, pinned in public/recordings/ so the window below (where the replay starts and stops) keeps matching the
// bytes. Every listed agent must have one, or the build fails.

export const HARNESSES_URL = 'https://sandbox.tangle.tools/harnesses.json';

export type Recording = {
  /** URL of an asciinema v2 recording under /recordings/. */
  cast: string;
  /** Where the replay starts, in ms: the first frame with the agent's screen on it, so it never opens on an empty terminal. */
  startMs: number;
  /** Where it ends, in ms: just after the agent printed its answer. The replay holds this frame, and it is the one drawn when nothing moves. */
  endMs: number;
  /** Replay speed. A run that took a minute plays in half of that at 2. */
  speed?: number;
  /** A wait longer than this is shortened to it, for a headless run that sits silent while the model thinks. */
  maxGapMs?: number;
  /** The first row of the agent's screen that is drawn. The terminal shows VIEW_ROWS rows from here, so the box fits its words. */
  top?: number;
  /** The sandbox the session ran in. */
  sandboxId: string;
  /** The day it ran, as an ISO date. */
  date: string;
  /** A headless run's quiet tail after its last line, in ms, which the window includes and the run time does not. */
  tailMs?: number;
  /** The page that shows the whole run this recording is from, when there is one. */
  run?: string;
  /** What the proof line says was done to the playback, if anything. */
  note?: 'waits shortened' | '2× speed';
};

export type Harness = {
  id: string;
  name: string;
  /** A pinned copy under /images/harness/. */
  logo: string;
  /** Registry destination for a new sandbox with this agent selected, when offered. */
  launchHref?: string;
  recording: Recording;
};

/** How many rows of the agent's screen the terminal shows. */
export const VIEW_ROWS = 24;

const CATALOG_DAY = '2026-11-18';
const GRID_DAY = '2026-12-16';
const HEADLESS = { startMs: 0, maxGapMs: 1200, tailMs: 1_500, note: 'waits shortened' } as const;
/** The page for the 16 Dec run the three recordings below came from (src/pages/runs/five-agents.astro). */
export const GRID_RUN = '/runs/five-agents/';

// Each recording's window was read off its cast with scripts/recordings/cast_report.py: it starts at the agent's first
// screen (never the start-up lines before it) and ends where the agent has printed its result, and the replay holds that
// frame. Claude Code, Codex and Kimi Code are from the 16 Dec 2026 run in public/recordings/agent-grid/
// (scripts/recordings/record-agent-grid.md); the others are Sandbox's catalog captures of 18 Nov 2026, pinned in
// public/recordings/harnesses/. A headless run draws no screen: it plays from the command, its long waits shortened to
// 1.2 s, and ends 1.5 s after its last line. `top` crops each agent's 32-row screen to the VIEW_ROWS rows that carry its work.
const recordings: Record<string, Recording> = {
  'claude-code': { cast: '/recordings/agent-grid/claude-code-2.cast', startMs: 3_700, endMs: 24_600, top: 8, sandboxId: 'sandbox-us1-241d99da21d6', date: GRID_DAY, run: GRID_RUN },
  codex: { cast: '/recordings/agent-grid/codex-1.cast', startMs: 3_000, endMs: 46_100, speed: 2, note: '2× speed', sandboxId: 'sandbox-us1-184b6fa72cf4', date: GRID_DAY, run: GRID_RUN },
  'kimi-code': { cast: '/recordings/agent-grid/kimi-code.cast', startMs: 36_000, endMs: 74_700, speed: 2, note: '2× speed', top: 4, sandboxId: 'sandbox-us1-548f25d56544', date: GRID_DAY, run: GRID_RUN },
  opencode: { cast: '/recordings/harnesses/opencode.cast', startMs: 13_000, endMs: 23_000, sandboxId: 'sandbox-23d49c665a9e', date: CATALOG_DAY },
  pi: { cast: '/recordings/harnesses/pi.cast', startMs: 4_100, endMs: 8_000, top: 2, sandboxId: 'sandbox-0fc77bbecd11', date: CATALOG_DAY },
  hermes: { cast: '/recordings/harnesses/hermes.cast', startMs: 7_100, endMs: 17_500, top: 4, sandboxId: 'sandbox-a55b747b858f', date: CATALOG_DAY },
  openclaw: { cast: '/recordings/harnesses/openclaw-headless.cast', ...HEADLESS, endMs: 3_800, sandboxId: 'sandbox-a0daa1f53f13', date: CATALOG_DAY },
  prime: { cast: '/recordings/harnesses/prime-headless.cast', ...HEADLESS, endMs: 8_100, sandboxId: 'sandbox-6f425c896a36', date: CATALOG_DAY },
  'factory-droids': { cast: '/recordings/harnesses/factory-droids-headless.cast', ...HEADLESS, endMs: 6_700, sandboxId: 'sandbox-db82993bb987', date: CATALOG_DAY },
  exo: { cast: '/recordings/harnesses/exo-headless.cast', ...HEADLESS, endMs: 5_100, sandboxId: 'sandbox-d47afd2cf8bd', date: CATALOG_DAY },
  nanocode: { cast: '/recordings/harnesses/nanocode-headless.cast', ...HEADLESS, endMs: 3_900, sandboxId: 'sandbox-d43530dde73f', date: CATALOG_DAY },
  acp: { cast: '/recordings/harnesses/acp-headless.cast', ...HEADLESS, endMs: 9_900, top: 2, sandboxId: 'sandbox-db99cde50014', date: CATALOG_DAY },
};

/** The pinned logo for each registry id. A registry id with no file here fails the build, so no tile is ever blank. */
const logos: Record<string, string> = {
  opencode: 'opencode.svg', 'claude-code': 'claude-code.svg', codex: 'codex.png', 'kimi-code': 'kimi-code.png',
  openclaw: 'openclaw.png', hermes: 'hermes.png', prime: 'prime-agent.png', pi: 'pi.svg', 'factory-droids': 'factory-droids.svg',
  exo: 'exo.svg', nanocode: 'nanocode.svg', acp: 'acp.png',
};

let loaded: Promise<Harness[]> | undefined;

type RegistryHarness = { id: string; name: string; launchHref?: string; capture?: { ok?: boolean } };

/**
 * The harnesses whose capture ran, in the registry's order, each with its recording. A harness the registry marks
 * `capture.ok: false` (its sandbox failed to start the agent) is not listed. A listed one with no recording, or a recording
 * for one the registry does not list as working, fails the build.
 */
export function loadHarnesses(): Promise<Harness[]> {
  loaded ??= (async () => {
    const response = await fetch(HARNESSES_URL);
    if (!response.ok) throw new Error(`Harness registry returned ${response.status}`);
    const body = (await response.json()) as { harnesses?: RegistryHarness[] };
    if (!body.harnesses?.length) throw new Error('Harness registry lists no harnesses');
    const working = body.harnesses.filter((h) => h.capture?.ok === true);
    const stray = Object.keys(recordings).filter((id) => !working.some((h) => h.id === id));
    if (stray.length) throw new Error(`harnesses: a recording is pinned for ${stray.join(', ')}, which the registry does not list as working`);
    return working.map(({ id, name, launchHref }) => {
      const logo = logos[id];
      if (!logo) throw new Error(`harnesses: no pinned logo for "${id}"; add it to public/images/harness/ and to logos in src/data/harnesses.ts`);
      const recording = recordings[id];
      if (!recording) throw new Error(`harnesses: "${id}" works in the registry but has no recording; pin one in public/recordings/ and add its window`);
      const setup = `https://sandbox.tangle.tools/dashboard/new?harness=${encodeURIComponent(id)}`;
      return { id, name, logo: `/images/harness/${logo}`, recording, launchHref: launchHref === setup ? setup : undefined };
    });
  })();
  return loaded;
}

/** How long the agent ran in the recording, as the proof line prints it: "21 seconds", "1 minute 5 seconds". */
export function runTime(recording: Recording): string {
  const seconds = Math.round((recording.endMs - recording.startMs - (recording.tailMs ?? 0)) / 1000);
  const unit = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
  return seconds < 60 ? unit(seconds, 'second') : `${unit(Math.floor(seconds / 60), 'minute')} ${unit(seconds % 60, 'second')}`;
}

/** "Nov 18, 2026" */
export const recordedOn = (isoDate: string) =>
  new Date(`${isoDate}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
