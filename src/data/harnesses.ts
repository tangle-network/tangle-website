// The coding agents that run on Tangle. The list comes from Sandbox's harness registry, served at HARNESSES_URL. Only an
// agent whose capture in that registry ran (`capture.ok`) is listed: an agent whose sandbox failed to start is left out,
// never drawn with something else in its place.

export const HARNESSES_URL = 'https://sandbox.tangle.tools/harnesses.json';

export type Harness = {
  id: string;
  name: string;
  /** A pinned copy under /images/harness/. */
  logo: string;
  /** Registry destination for a new sandbox with this agent selected, when offered. */
  launchHref?: string;
};

/** The page of the benchmark run (src/pages/runs/five-agents.astro). */
export const GRID_RUN = '/runs/five-agents/';

/** The pinned logo for each registry id. A registry id with no file here fails the build, so no tile is ever blank. */
const logos: Record<string, string> = {
  opencode: 'opencode.svg', 'claude-code': 'claude-code.svg', codex: 'codex.png', 'kimi-code': 'kimi-code.png',
  openclaw: 'openclaw.png', hermes: 'hermes.png', prime: 'prime-agent.png', pi: 'pi.svg', 'factory-droids': 'factory-droids.svg',
  exo: 'exo.svg', nanocode: 'nanocode.svg', acp: 'acp.png', grok: 'grok.svg',
};

export function harnessLogo(id: string) {
  const logo = logos[id];
  if (!logo) throw new Error(`harnesses: no pinned logo for "${id}"; add it to public/images/harness/ and to logos in src/data/harnesses.ts`);
  return `/images/harness/${logo}`;
}

let loaded: Promise<Harness[]> | undefined;

type RegistryHarness = { id: string; name: string; launchHref?: string; capture?: { ok?: boolean } };

/**
 * The harnesses whose capture ran, in the registry's order. A harness the registry marks `capture.ok: false` (its
 * sandbox failed to start the agent) is not listed.
 */
export function loadHarnesses(): Promise<Harness[]> {
  loaded ??= (async () => {
    const response = await fetch(HARNESSES_URL);
    if (!response.ok) throw new Error(`Harness registry returned ${response.status}`);
    const body = (await response.json()) as { harnesses?: RegistryHarness[] };
    if (!body.harnesses?.length) throw new Error('Harness registry lists no harnesses');
    const working = body.harnesses.filter((h) => h.capture?.ok === true);
    return working.map(({ id, name, launchHref }) => {
      const setup = `https://sandbox.tangle.tools/dashboard/new?harness=${encodeURIComponent(id)}`;
      return { id, name, logo: harnessLogo(id), launchHref: launchHref === setup ? setup : undefined };
    });
  })();
  return loaded;
}
