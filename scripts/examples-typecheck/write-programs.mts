// Writes every program the home page can show, one file per combination of its listed choices, for tsc to check against
// the published SDK. Text a reader types is covered by strings that would break careless quoting.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { every } from './program-choices.mts';

const out = new URL('./programs/', import.meta.url);
rmSync(out, { recursive: true, force: true });
mkdirSync(out);
let count = 0;
for (const { file, source } of every()) { writeFileSync(new URL(`${file}.mts`, out), source); count++; }
console.log(`${count} home page programs to typecheck`);
