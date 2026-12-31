import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { HEDGED_NUMBER, lintCopy, repeatedSentences } from './check-public.mjs';

const root = 'dist/client/';
const documents = ['index.html', 'pricing/index.html', 'compare.md', 'llms.txt', 'llms-full.txt'];
for (const dir of ['compare', 'guides']) {
  for (const file of readdirSync(root + dir, { recursive: true })) {
    if (/\.(?:md|html)$/.test(file)) documents.push(dir + '/' + file);
  }
}

// A rival's pricing page may be linked only as the source of a price: from a table row that states a dollar amount.
const withoutPriceRows = (body) => body
  .replace(/<tr\b[^>]*>(?:(?!<\/tr>)[\s\S])*<\/tr>/g, (row) => (/\$\d/.test(row) ? '' : row))
  .replace(/^\|.*\$\d.*\|$/gm, '');

test('a rival pricing link passes only in a table row that states a price', () => {
  const link = '<a href="https://e2b.dev/pricing">e2b.dev/pricing</a>', md = '[e2b.dev/pricing](https://e2b.dev/pricing)';
  for (const source of [`<tr><td>$0.3312</td><td>${link}</td></tr>`, `| E2B | $0.3312 | ${md} |`]) assert.doesNotMatch(withoutPriceRows(source), /e2b\.dev/);
  for (const other of [`<p>E2B costs $0.33. ${link}</p>`, `<tr><td>E2B</td><td>${link}</td></tr>`, `| E2B | ${md} |`, `<tr><td>$1</td></tr><tr><td>${link}</td></tr>`]) assert.match(withoutPriceRows(other), /e2b\.dev/);
});

test('comparison pages and their shared tables keep pricing links and plan recommendations on Tangle', () => {
  for (const file of documents) {
    const body = readFileSync(root + file, 'utf8');
    assert.doesNotMatch(body, /When to choose (?:another provider|E2B|Modal|Daytona)|Alternatives as of|each cell linked to the rival/i, file);
    for (const [, link] of withoutPriceRows(body).matchAll(/(?:href="|\]\()(https?:\/\/[^"\s)]+)/g)) {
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

const page = (body) => `<html><head><title>T</title></head><body><main>${body}</main></body></html>`;
const fails = (html, route = '/pricing/') => lintCopy(html, { voice: true, route }).failures.filter((f) => f.kind === 'body').map((f) => f.rule);

test('a hedge before a number we print fails on tangle.tools', () => {
  for (const line of [
    'Start with $5. That buys about 100 hours of an agent’s computer.',
    'About 5¢ an hour for an agent’s computer.',
    'On Pay as you go, run up to 100 sandboxes at once.',
    'Run your agent for about a third of E2B’s hourly rate.',
    'Compute for 1,000 jobs comes to roughly $4.21.',
    'Set ttlMs to request as much as 48 hours.',
    'Your first $5 covers nearly 100 hours.',
  ]) assert.deepEqual(fails(page(`<p>${line}</p>`)), ['hedged number'], line);
  for (const line of ['Your agent gets its own computer for 98 hours.', 'Run it for under a third of E2B’s hourly rate.', 'Read about agent spending caps.']) {
    assert.deepEqual(fails(page(`<p>${line}</p>`)), [], line);
  }
  assert.match(HEDGED_NUMBER.source, /up to/);
  // A dated post quotes its sources and is reported, not failed; the docs keep measured ranges.
  const quote = page('<p>OpenAI and Thrive report about a third of preparation time saved.</p>');
  assert.deepEqual(fails(quote, '/blog/ai-accountant-complex-tax-returns/'), []);
  assert.equal(lintCopy(quote, { voice: true, route: '/blog/ai-accountant-complex-tax-returns/' }).body.some((b) => b.rule === 'hedged number'), true);
  assert.deepEqual(lintCopy(quote, { voice: false, route: '/sandbox/cost' }).failures, []);
});

test('the same sentence twice on one page fails', () => {
  const note = 'The models ran on Claude, ChatGPT and Kimi Code plans, so Tangle billed only the sandboxes.';
  assert.deepEqual(fails(page(`<p>${note}</p><table><tr><td>Claude plan</td></tr></table><p class="note">${note}</p>`)), ['repeated sentence']);
  const run = 'Each coding agent can run for 48 hours.';
  assert.deepEqual(repeatedSentences(`${run} You pay by the second.\nPlans. ${run}`), [run]);
  // Labels, table cells, chart rows and code repeat by design.
  assert.deepEqual(repeatedSentences('Copy\nCopy\nNo plan limit on sandboxes at a time\nNo plan limit on sandboxes at a time\nYes.\nYes.'), []);
  const sample = '<pre><code>const client = new Sandbox({ apiKey, baseUrl: "https://sandbox.tangle.tools" });</code></pre>';
  assert.deepEqual(fails(page(sample + sample)), []);
  assert.deepEqual(repeatedSentences('Read the guide [/guides/a/] before you start the run.\nRead the guide [/guides/b/] before you start the run.'), ['Read the guide before you start the run.']);
});
