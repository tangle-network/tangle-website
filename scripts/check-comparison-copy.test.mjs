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

// Cloudflare can replace package@version with an email-protection link. JavaScript
// restores it in browsers, but agents reading the response get an unusable command.
function exposedPins(html) {
  const visible = html
    .replace(/<(script|style|textarea)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<!--email_off-->[\s\S]*?<!--\/email_off-->/g, '')
    .replace(/<!--[\s\S]*?-->|<[^>]+>/g, ' ');
  return visible.match(/@[\w.-]+\/[\w.-]+@\d+(?:\.\d+){1,2}\b/g) ?? [];
}

test('only a paired email_off marker protects visible scoped npm versions', () => {
  const pin = '@scope/agent-server@1.2.3';
  const command = `<code>npm install ${pin}</code>`;
  const guarded = `<!--email_off-->${command}<!--/email_off-->`;
  assert.deepEqual(exposedPins(guarded + command), [pin]);
  assert.deepEqual(exposedPins(`<!--email_off-->${command}`), [pin]);
  assert.deepEqual(exposedPins(`<script>${pin}</script><a href="/${pin}">a@b.com</a>`), []);
  assert.deepEqual(exposedPins(`<pre>{"args":["-y","${pin}"]}</pre>`), [pin]);
});

test('pinned npm commands remain readable in raw HTML on every page', () => {
  for (const file of readdirSync(root, { recursive: true })) {
    if (!file.endsWith('.html') || file.startsWith('recordings/')) continue;
    const pins = exposedPins(readFileSync(root + file, 'utf8'));
    assert.deepEqual(pins, [], file + ' needs scoped <!--email_off--> markers around ' + pins.join(', '));
  }
});
