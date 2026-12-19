// Full-page screenshots of named routes at named widths, so a reviewer looks at the rendered page rather than at CSS.
// scripts/preview-gate.sh runs it in deploy.yml's Playwright image after check-frame.mjs, against the same preview.
//
//   node scripts/preview-shots.mjs [base-url]          default http://127.0.0.1:4321 (astro preview)
//
// PREVIEW_ROUTES (comma-separated paths, default /), PREVIEW_WIDTHS (default 1440,390) and PREVIEW_OUT (default
// preview-shots) choose what is shot and where. Each file is <route slug>-<width>.png ("/" is "home"), and
// manifest.json lists route, width, status, title and page height. Widths of 680 px and under load as a phone, as in
// check-frame.mjs. Playwright is owned by examples-typecheck; PLAYWRIGHT_MODULE and CHROME_PATH point at another.
// PREVIEW_VIDEO=<css selector> also records <route slug>-<width>.webm per route and width: the page loads at the top,
// scrolls the first match into view as a visitor would, and holds there for PREVIEW_VIDEO_MS (default 12000), so a pull
// request can show motion (a recording that starts by itself, a reveal) and not only a still.
// PREVIEW_SECTIONS="name=<css selector>@<ms>;..." also shoots each named element a route has, with motion on: the page
// loads, scrolls the element into view and holds it there for <ms>, so a story that plays by itself is shot mid-play or
// finished rather than on its first frame. Each file is <route slug>-<name>-<width>.png; a route without it is skipped.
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
const video = process.env.PREVIEW_VIDEO;
const holdMs = Number(process.env.PREVIEW_VIDEO_MS || 12000);
for (const width of video ? widths : []) {
  for (const route of routes) {
    const file = `${slug(route)}-${width}.webm`;
    const dir = join(out, `.video-${slug(route)}-${width}`);
    const size = { width, height: 900 };
    const context = await browser.newContext({ viewport: size, recordVideo: { dir, size },
      ...(width <= 680 ? { isMobile: true, hasTouch: true } : {}) });
    const page = await context.newPage();
    try {
      await page.goto(base + route, { waitUntil: 'load', timeout: 60000 });
      await page.waitForTimeout(1200);
      const target = page.locator(video).first();
      if (await target.count()) {
        await target.evaluate(element => element.scrollIntoView({ behavior: 'smooth', block: 'start' }));
        await page.waitForTimeout(holdMs);
        shots.push({ route, width, file, video: true, status: 200 });
      } else {
        // A route without the element records no video; that is a note unless no route has it.
        shots.push({ route, width, file: null, video: true, skipped: true, note: `no element matches ${video}` });
      }
    } catch (error) {
      shots.push({ route, width, file: null, video: true, error: String(error).split('\n')[0] });
    } finally {
      await page.close();
      await context.close();
      const [recorded] = await fs.readdir(dir).catch(() => []);
      if (recorded) await fs.rename(join(dir, recorded), join(out, file));
      await fs.rm(dir, { recursive: true, force: true });
    }
  }
}
const sections = (process.env.PREVIEW_SECTIONS || '').split(';').map(item => item.trim()).filter(Boolean).map(item => {
  const match = /^([\w-]+)=(.+)@(\d+)$/.exec(item);
  if (!match) throw new Error(`PREVIEW_SECTIONS: give name=<css selector>@<ms>, not ${item}`);
  return { name: match[1], selector: match[2], holdMs: Number(match[3]) };
});
for (const width of sections.length ? widths : []) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, ...(width <= 680 ? { isMobile: true, hasTouch: true } : {}) });
  for (const route of routes) {
    // Each section gets its own page, so their clocks run side by side and a route costs its longest hold.
    await Promise.all(sections.map(async ({ name, selector, holdMs }) => {
      const file = `${slug(route)}-${name}-${width}.png`;
      const page = await context.newPage();
      try {
        await page.goto(base + route, { waitUntil: 'load', timeout: 60000 });
        await page.waitForTimeout(800);
        const target = page.locator(selector).first();
        if (!await target.count()) return;
        await target.evaluate(element => element.scrollIntoView({ block: 'start' }));
        await page.waitForTimeout(holdMs);
        // A tall element is shot in one viewport as tall as it is, so frames that draw only on screen (a sandboxed
        // preview) are drawn; the site header that follows the scroll is hidden so it does not cover the element.
        // A taller viewport can relayout the element, so it is measured again until it fits.
        for (let tries = 0, view = 900; tries < 4; tries += 1) {
          const height = Math.ceil((await target.boundingBox())?.height ?? 0);
          if (height <= view) break;
          view = Math.min(height + 2, 4000);
          await page.setViewportSize({ width, height: view });
          await page.waitForTimeout(400);
        }
        await target.evaluate(element => {
          for (const node of document.querySelectorAll('body *')) {
            const { position } = getComputedStyle(node);
            if ((position === 'fixed' || position === 'sticky') && !node.contains(element)) node.style.visibility = 'hidden';
          }
          element.scrollIntoView({ block: 'start' });
        });
        await page.waitForTimeout(600);
        await target.screenshot({ path: join(out, file) });
        shots.push({ route, width, file, section: name, status: 200 });
      } catch (error) {
        shots.push({ route, width, file: null, section: name, error: String(error).split('\n')[0] });
      } finally {
        await page.close();
      }
    }));
  }
  await context.close();
}
await browser.close();

await fs.writeFile(join(out, 'manifest.json'), `${JSON.stringify({ base, widths, routes, shots }, null, 1)}\n`);
const videos = shots.filter(shot => shot.video);
const noVideo = videos.length > 0 && videos.every(shot => shot.skipped);
const failed = shots.filter(shot => (shot.skipped ? noVideo : !shot.file || shot.status !== 200));
for (const shot of shots.filter(shot => shot.skipped)) console.error(`${shot.width} ${shot.route}: ${shot.note}, so no video`);
for (const shot of failed) console.error(`${shot.width} ${shot.route}: ${shot.error ?? shot.note ?? `HTTP ${shot.status}`}`);
console.log(`preview-shots ${failed.length ? 'FAILED' : 'ok'}: ${shots.length - failed.length} of ${shots.length} screenshots and videos in ${out}`);
process.exit(failed.length ? 1 : 0);
