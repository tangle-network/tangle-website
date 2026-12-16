// Proof-only (never merged): before/after shots of the home page's code examples section at 1440 and 390.
// usage: node scripts/quickstart-shots.mjs <after origin> <before origin>
import { createRequire } from 'node:module';
const { chromium } = createRequire(new URL('./examples-typecheck/package.json', import.meta.url))('playwright');

const [after = 'http://127.0.0.1:4321', before = 'https://tangle.tools'] = process.argv.slice(2);
const shot = (name, buf) => {
  const b64 = buf.toString('base64');
  for (let i = 0; i < b64.length; i += 3000) console.log(`SHOT ${name} ${i / 3000} ${b64.slice(i, i + 3000)}`);
  console.log(`SHOTEND ${name}`);
};
const browser = await chromium.launch({ headless: true });
for (const [label, origin] of [['before', before], ['after', after]]) {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    const context = await browser.newContext({ viewport: { width, height }, ...(width < 700 ? { isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : {}) });
    await context.route('**/*', route => ['GET', 'HEAD', 'OPTIONS'].includes(route.request().method()) ? route.continue() : route.abort());
    const page = await context.newPage();
    await page.goto(`${origin}/`, { waitUntil: 'load', timeout: 60000 });
    const section = page.locator('#quickstart');
    await section.scrollIntoViewIfNeeded();
    await page.waitForTimeout(3000);
    // The bottom of the section: where the workbench ends and the new row sits.
    const box = await section.boundingBox();
    const clipHeight = Math.min(box.height, width < 700 ? 900 : 640);
    await page.evaluate(y => window.scrollTo(0, y), Math.max(0, box.y + window.scrollY + box.height - clipHeight - 40));
    await page.waitForTimeout(800);
    const now = await section.boundingBox();
    const buf = await page.screenshot({ type: 'jpeg', quality: 60, scale: 'css',
      clip: { x: 0, y: Math.max(0, now.y + now.height - clipHeight - 40), width, height: Math.min(clipHeight + 80, height) } });
    shot(`${label}-${width}`, buf);
    const row = await page.locator('.quickstart-start').count();
    console.log(`WALK ${JSON.stringify({ kind: 'quickstart', label, width, ctaRow: row, href: row ? await page.locator('.quickstart-start a').getAttribute('href') : null })}`);
    await context.close();
  }
}
await browser.close();
