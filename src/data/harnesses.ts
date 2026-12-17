// The coding agents that run on Tangle, and the recordings the home page replays for them.
//
// The list and its count come from Sandbox's harness registry, served at HARNESSES_URL, so the heading's number is the
// registry's and moves with it. A recording is a real session in a Tangle sandbox, pinned in public/recordings/ so the
// window below (where the replay starts and stops) keeps matching the bytes. An agent with no usable recording is still
// listed; the page says so instead of drawing something else in its place.

export const HARNESSES_URL = 'https://sandbox.tangle.tools/harnesses.json';

export type Recording = {
  /** URL of an asciinema v2 recording under /recordings/. */
  cast: string;
  /** Where the replay starts, in ms: the first frame with the agent's screen on it, so it never opens on an empty terminal. */
  startMs: number;
  /** Where it ends, in ms: just after the agent printed its answer. Left out, the last event. */
  endMs?: number;
  /** Replay speed. A run that took a minute plays in half of that at 2. */
  speed?: number;
  /** A wait longer than this is shortened to it, for a headless run that sits silent while the model thinks. */
  maxGapMs?: number;
  /** The sandbox the session ran in. */
  sandboxId: string;
  /** The day it ran, as an ISO date. */
  date: string;
  /** What the proof line says was done to the playback, if anything. */
  note?: 'waits shortened' | '2× speed';
};

export type Harness = {
  id: string;
  name: string;
  /** A pinned copy under /images/harness/. */
  logo: string;
  recording?: Recording;
};

const CATALOG_DAY = '2026-11-18';
const GRID_DAY = '2026-12-16';
const HEADLESS = { startMs: 0, maxGapMs: 1200, note: 'waits shortened' } as const;

// Each recording's window was read off its cast: Claude Code, Codex and Kimi Code from the 16 Dec 2026 run in
// public/recordings/agent-grid/ (scripts/recordings/record-agent-grid.md); the others from Sandbox's catalog captures of
// 18 Nov 2026, pinned in public/recordings/harnesses/. Sessions that never draw a screen (headless) play from the command.
const recordings: Record<string, Recording> = {
  'claude-code': { cast: '/recordings/agent-grid/claude-code-2.cast', startMs: 3_000, endMs: 24_800, sandboxId: 'sandbox-us1-241d99da21d6', date: GRID_DAY },
  codex: { cast: '/recordings/agent-grid/codex-1.cast', startMs: 3_000, endMs: 46_100, speed: 2, note: '2× speed', sandboxId: 'sandbox-us1-184b6fa72cf4', date: GRID_DAY },
  'kimi-code': { cast: '/recordings/agent-grid/kimi-code.cast', startMs: 36_000, endMs: 71_700, speed: 2, note: '2× speed', sandboxId: 'sandbox-us1-548f25d56544', date: GRID_DAY },
  opencode: { cast: '/recordings/harnesses/opencode.cast', startMs: 13_000, endMs: 23_000, sandboxId: 'sandbox-23d49c665a9e', date: CATALOG_DAY },
  pi: { cast: '/recordings/harnesses/pi.cast', startMs: 4_000, endMs: 8_000, sandboxId: 'sandbox-0fc77bbecd11', date: CATALOG_DAY },
  hermes: { cast: '/recordings/harnesses/hermes.cast', startMs: 7_100, endMs: 17_500, sandboxId: 'sandbox-a55b747b858f', date: CATALOG_DAY },
  openclaw: { cast: '/recordings/harnesses/openclaw-headless.cast', ...HEADLESS, sandboxId: 'sandbox-a0daa1f53f13', date: CATALOG_DAY },
  prime: { cast: '/recordings/harnesses/prime-headless.cast', ...HEADLESS, sandboxId: 'sandbox-6f425c896a36', date: CATALOG_DAY },
  'factory-droids': { cast: '/recordings/harnesses/factory-droids-headless.cast', ...HEADLESS, sandboxId: 'sandbox-db82993bb987', date: CATALOG_DAY },
  exo: { cast: '/recordings/harnesses/exo-headless.cast', ...HEADLESS, sandboxId: 'sandbox-d47afd2cf8bd', date: CATALOG_DAY },
  nanocode: { cast: '/recordings/harnesses/nanocode-headless.cast', ...HEADLESS, sandboxId: 'sandbox-d43530dde73f', date: CATALOG_DAY },
  acp: { cast: '/recordings/harnesses/acp-headless.cast', ...HEADLESS, sandboxId: 'sandbox-db99cde50014', date: CATALOG_DAY },
};

/** The pinned logo for each registry id. A registry id with no file here fails the build, so no tile is ever blank. */
const logos: Record<string, string> = {
  opencode: 'opencode.svg', 'claude-code': 'claude-code.svg', codex: 'codex.png', 'kimi-code': 'kimi-code.png',
  openclaw: 'openclaw.png', hermes: 'hermes.png', prime: 'prime-agent.png', pi: 'pi.svg', 'factory-droids': 'factory-droids.svg',
  exo: 'exo.svg', amp: 'amp.svg', nanoclaw: 'nanoclaw.png', nanocode: 'nanocode.svg', acp: 'acp.png', cursor: 'cursor.svg', grok: 'grok.svg',
};

let loaded: Promise<Harness[]> | undefined;

/** Every harness in the registry, in its order, with its recording when it has one. */
export function loadHarnesses(): Promise<Harness[]> {
  loaded ??= (async () => {
    const response = await fetch(HARNESSES_URL);
    if (!response.ok) throw new Error(`Harness registry returned ${response.status}`);
    const body = (await response.json()) as { harnesses?: { id: string; name: string }[] };
    if (!body.harnesses?.length) throw new Error('Harness registry lists no harnesses');
    const unknown = Object.keys(recordings).filter((id) => !body.harnesses!.some((h) => h.id === id));
    if (unknown.length) throw new Error(`harnesses: a recording is pinned for ${unknown.join(', ')}, which the registry does not list`);
    return body.harnesses.map(({ id, name }) => {
      const logo = logos[id];
      if (!logo) throw new Error(`harnesses: no pinned logo for "${id}"; add it to public/images/harness/ and to logos in src/data/harnesses.ts`);
      return { id, name, logo: `/images/harness/${logo}`, recording: recordings[id] };
    });
  })();
  return loaded;
}

/** "Nov 18, 2026" */
export const recordedOn = (isoDate: string) =>
  new Date(`${isoDate}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
