// Full-page screenshots of named routes at named widths, so a reviewer looks at the rendered page rather than at CSS.
// scripts/preview-gate.sh runs it in deploy.yml's Playwright image after check-frame.mjs, against the same preview.
//
//   node scripts/preview-shots.mjs [base-url]          default http://127.0.0.1:4321 (astro preview)
//
// PREVIEW_ROUTES (comma-separated paths, default /), PREVIEW_WIDTHS (default 1440,390) and PREVIEW_OUT (default
// preview-shots) choose what is shot and where. Each file is <route slug>-<width>.png ("/" is "home"), and
// manifest.json lists route, width, status, title and page height. Widths of 680 px and under load as a phone, as in
// check-frame.mjs. Playwright is owned by examples-typecheck; PLAYWRIGHT_MODULE and CHROME_PATH point at another.
import { createRequire } from 'node:module';
import fs from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const { chromium } = process.env.PLAYWRIGHT_MODULE
  ? await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href)
  : createRequire(new URL('./examples-typecheck/package.json', import.meta.url))('playwright');
const base = new URL(process.argv[2] ?? 'http://127.0.0.1:4321').origin;
const routes = (process.env.PREVIEW_ROUTES || '/').split(',').map(route => route.trim()).filter(Boolean);
const widths = (process.env.PREVIEW_WIDTHS || '1440,390').split(',').map(Number);
const out = process.env.PREVIEW_OUT || 'preview-shots';
const slug = route => route.replace(/^\/+|\/+$/g, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'home';

// A preview started just before this script can still be coming up: wait up to 30 s for the home page.
for (const deadline = Date.now() + 30000; ;) {
  try {
    if ((await fetch(base + '/', { signal: AbortSignal.timeout(5000) })).ok) break;
  } catch {}
  if (Date.now() >= deadline) throw new Error(`${base} did not answer within 30 s`);
  await new Promise(resolve => setTimeout(resolve, 1000));
}

// Scroll the page through once so lazy images and reveal-on-scroll sections render, then return to the top.
async function settle() {
  const step = Math.max(200, Math.floor(innerHeight * 0.8));
  for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
    scrollTo(0, y);
    await new Promise(resolve => setTimeout(resolve, 60));
  }
  scrollTo(0, 0);
  await Promise.all([...document.images].filter(image => !image.complete)
    .map(image => new Promise(resolve => { image.onload = image.onerror = resolve; setTimeout(resolve, 3000); })));
  await document.fonts.ready;
}

await fs.mkdir(out, { recursive: true });
const browser = await chromium.launch({ headless: true, ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}) });
const shots = [];
for (const width of widths) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, ...(width <= 680 ? { isMobile: true, hasTouch: true } : {}) });
  for (const route of routes) {
    const file = `${slug(route)}-${width}.png`;
    const page = await context.newPage();
    try {
      const response = await page.goto(base + route, { waitUntil: 'load', timeout: 60000 });
      await page.evaluate(settle);
      await page.waitForTimeout(400);
      await page.screenshot({ path: join(out, file), fullPage: true, animations: 'disabled' });
      shots.push({ route, width, file, status: response?.status() ?? null, title: await page.title(),
        height: await page.evaluate(() => document.documentElement.scrollHeight) });
    } catch (error) {
      shots.push({ route, width, file: null, error: String(error).split('\n')[0] });
    } finally {
      await page.close();
    }
  }
  await context.close();
}
await browser.close();

await fs.writeFile(join(out, 'manifest.json'), `${JSON.stringify({ base, widths, routes, shots }, null, 1)}\n`);
const failed = shots.filter(shot => !shot.file || shot.status !== 200);
for (const shot of failed) console.error(`${shot.width} ${shot.route}: ${shot.error ?? `HTTP ${shot.status}`}`);
console.log(`preview-shots ${failed.length ? 'FAILED' : 'ok'}: ${shots.length - failed.length} of ${shots.length} screenshots in ${out}`);
process.exit(failed.length ? 1 : 0);
