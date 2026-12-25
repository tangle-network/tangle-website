// After a publish: the site serves this build, and its homepage and one example open and work in a browser.
// What the pages do is checked before the publish (example-editor.test.mjs).
//
//   node scripts/check-served.mjs <base-url> <revision>
import { createRequire } from 'node:module';

const { chromium } = createRequire(new URL('./examples-typecheck/package.json', import.meta.url))('playwright');
const [address, revision] = process.argv.slice(2);
const base = new URL(address).origin;
const browser = await chromium.launch();

// For a while after a release an edge can still answer with the last page, or with the new page but not yet its
// scripts, so a visit that fails is made again for 150 seconds.
for (const end = Date.now() + 150000; ; await new Promise(resolve => setTimeout(resolve, 5000))) {
  const page = await browser.newPage();
  try {
    await page.route(url => url.origin !== base, route => route.abort());
    for (const [path, works] of [['/', '.home-top astro-island:not([ssr])'], ['/examples/?example=sandboxes/fix-a-test', '.company-examples:enabled .qs-code']]) {
      await page.goto(base + path, { waitUntil: 'domcontentloaded', timeout: 15000 });
      const served = await page.locator('html').getAttribute('data-build-revision');
      if (served !== revision) throw new Error(`${path} serves ${served}, not ${revision}`);
      await page.locator(works).first().waitFor({ timeout: 15000 });
    }
    break;
  } catch (error) {
    if (Date.now() > end) throw error;
    console.log(`again: ${error.message.split('\n')[0]}`);
  } finally {
    await page.close();
  }
}
await browser.close();
console.log(`check:served ok: ${base} serves ${revision}; the homepage and an example work`);
