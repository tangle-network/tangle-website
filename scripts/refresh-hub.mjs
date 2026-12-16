// Refresh the public name index only. Run with "tangle hub providers --json | node scripts/refresh-hub.mjs".
// Hub's app picker supports configured OAuth and API-key providers. Do not include account or grant data.
import { readFile, writeFile } from 'node:fs/promises';
import { text } from 'node:stream/consumers';
import assert from 'node:assert/strict';

const { providers } = JSON.parse(await text(process.stdin));
const entries = providers
  .filter(p => p.configured === true && ['oauth2', 'api_key'].includes(p.authKind))
  .map(({ providerId, title, authKind }) => {
    assert.match(providerId, /^[a-z0-9_-]+$/i);
    assert.equal(typeof title, 'string');
    return [providerId, [title, authKind]];
  })
  .sort((a, b) => {
    const left = a[1][0].toLowerCase(), right = b[1][0].toLowerCase();
    return left < right ? -1 : left > right ? 1 : 0;
  });
assert(entries.length > 0 && new Set(entries.map(([id]) => id)).size === entries.length);
const output = entries.map(([id, metadata]) => '  ' + JSON.stringify(id) + ': ' + JSON.stringify(metadata));
const destination = new URL('../src/data/hub-connectors.json', import.meta.url);
const before = JSON.parse(await readFile(destination, 'utf8'));
await writeFile(destination, '{\n' + output.join(',\n') + '\n}\n');
console.log(Object.keys(before).length, '→', entries.length, 'connectors. Review the public name changes before committing.');
