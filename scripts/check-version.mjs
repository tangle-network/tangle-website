import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const [revisionArgument, sourceArgument] = process.argv.slice(2);
if (revisionArgument && !/^[0-9a-f]{40}$/i.test(revisionArgument)) {
  throw new Error('Expected revision must be a full 40-character Git SHA');
}

const expected = revisionArgument
  ? {
      revision: revisionArgument.toLowerCase(),
      source: sourceArgument ?? 'explicit-build-environment',
    }
  : {
      revision: null,
      source: 'local-unversioned',
    };

const versionUrl = new URL('../dist/client/version.json', import.meta.url);
const body = await readFile(versionUrl, 'utf8');
const actual = JSON.parse(body);

assert.deepEqual(actual, expected);
assert.equal(body, `${JSON.stringify(expected)}\n`);

// Check the built HTML before the browser starts waiting for a new release at the edge.
for (const page of ['index.html', 'examples/index.html', 'examples/apps/index.html']) {
  const html = await readFile(new URL(page, versionUrl), 'utf8');
  const revision = html.match(/<html\b[^>]*\bdata-build-revision="([^"]+)"/)?.[1] ?? null;
  assert.equal(revision, expected.revision, `Unexpected build revision in ${page}`);
}

console.log(`Version sentinel matches ${JSON.stringify(expected)}`);
