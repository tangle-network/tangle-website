// Writes the home page's programs, one file each, for tsc to check against the published SDK: every combination of the
// other choices with one agent, and each program once with every other agent, since an agent changes only its name.
// Text a reader types is covered by strings that would break careless quoting.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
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
