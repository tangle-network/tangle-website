import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const root = 'dist/client/';
const documents = ['index.html', 'pricing/index.html', 'compare.md', 'llms.txt', 'llms-full.txt'];
for (const dir of ['compare', 'guides']) {
  for (const file of readdirSync(root + dir, { recursive: true })) {
    if (/\.(?:md|html)$/.test(file)) documents.push(dir + '/' + file);
  }
}

test('comparison pages and their shared tables keep pricing links and plan recommendations on Tangle', () => {
  for (const file of documents) {
    const body = readFileSync(root + file, 'utf8');
    assert.doesNotMatch(body, /When to choose (?:another provider|E2B|Modal|Daytona)|Alternatives as of|each cell linked to the rival/i, file);
    for (const [, link] of body.matchAll(/(?:href="|\]\()(https?:\/\/[^"\s)]+)/g)) {
      const { hostname, pathname } = new URL(link);
      if (hostname === 'tangle.tools' || hostname.endsWith('.tangle.tools')) continue;
      assert.doesNotMatch(pathname, /\/(?:pricing|billing)(?:\/|$)/i, file + ' links to ' + link);
    }
  }
});
