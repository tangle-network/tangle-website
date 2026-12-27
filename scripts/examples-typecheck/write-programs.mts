// Writes the home page's programs, one file each, for tsc to check against the published SDK: every combination of the
// other choices with one agent, and each program once with every other agent, since an agent changes only its name.
// Text a reader types is covered by strings that would break careless quoting.
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { every } from './program-choices.mts';

const out = new URL('./programs/', import.meta.url);
rmSync(out, { recursive: true, force: true });
mkdirSync(out);
const written = new Set<string>();
let count = 0;
for (const { file, id, agent, source } of every()) {
  if (agent !== 'codex' && written.has(id + agent)) continue;
  written.add(id + agent);
  writeFileSync(new URL(`${file}.mts`, out), source);
  count++;
}
console.log(`${count} home page programs to typecheck`);

// The Sandbox page shows short programs that begin with a client, and some with a sandbox, already made.
const uses = new URL('../../src/components/sandbox/uses/', import.meta.url);
const client = 'import { Sandbox } from "@tangle-network/sandbox/agent";\nconst client = new Sandbox({ apiKey: process.env.TANGLE_API_KEY! });\n';
for (const file of readdirSync(uses)) {
  const source = readFileSync(new URL(file, uses), 'utf8');
  writeFileSync(new URL(`use-${file}`, out), client + (/const box\b/.test(source) ? '' : 'const box = (await client.list())[0]!;\n') + source);
}
