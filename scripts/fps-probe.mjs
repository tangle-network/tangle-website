// Proof only (never merged): why a page drops frames while it scrolls. For each URL at 1440 and 390, three times:
// the capture tool's 12 s eased scroll to the bottom, every frame over 33 ms with the scroll position and the
// section in the middle of the screen, and Chromium's long-animation-frame entries with their script attribution.
// Usage: node scripts/fps-probe.mjs <url> [url...]   (prints one JSON line per run)
import { createRequire } from 'node:module';

const { chromium } = createRequire(new URL('./examples-typecheck/package.json', import.meta.url))('playwright');
const browser = await chromium.launch({ args: ['--hide-scrollbars'] });
// PROBE_SHOTS=1: before the frame runs, for each URL ("before" for a served URL, "after" for the local build) and
// width, a still of the nav over the page 1200 px down (top 320 px) and a 3 s scroll video under it, printed as
// base64 lines (SHOT/VIDEO <name> <data>), since a gate returns only its output.
if (process.env.PROBE_SHOTS === '1') {
  const { readFileSync, readdirSync, mkdtempSync } = await import('node:fs');
  const { join } = await import('node:path');
  const { tmpdir } = await import('node:os');
  for (const url of process.argv.slice(2)) {
    const tag = `${new URL(url).pathname.replace(/\//g, '') || 'home'}-${url.startsWith('http://127.0.0.1') ? 'after' : 'before'}`;
    for (const [w, h] of [[1440, 900], [390, 844]]) {
      const dir = mkdtempSync(join(tmpdir(), 'vid-'));
      const context = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, timezoneId: 'UTC', recordVideo: { dir, size: { width: Math.round(w / 2), height: Math.round(h / 2) } } });
      const page = await context.newPage();
      await page.goto(url, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => scrollTo(0, 1200));
      await page.waitForTimeout(700);
      const png = await page.screenshot({ clip: { x: 0, y: 0, width: w, height: 320 } });
      console.log(`SHOT nav-${tag}-${w}.png ${png.toString('base64')}`);
      await page.evaluate(async () => { const s = scrollY; const t0 = performance.now(); await new Promise((done) => { const f = (now) => { const k = Math.min(1, (now - t0) / 3000); scrollTo(0, s + 900 * k); k < 1 ? requestAnimationFrame(f) : done(); }; requestAnimationFrame(f); }); });
      await context.close();
      const vid = readdirSync(dir).find((f) => f.endsWith('.webm'));
      console.log(`VIDEO nav-${tag}-${w}.webm ${readFileSync(join(dir, vid)).toString('base64')}`);
    }
  }
}
// PROBE_AB=1 with PROBE_CSS: an interleaved A/B at 1440 only. Six pairs per URL, alternating which variant runs first,
// so host load drifting over the run cannot favour either (a sequential A-then-B read 6 drops vs 0 once, and a
// served-then-build run read the opposite).
if (process.env.PROBE_AB === '1') {
  for (const url of process.argv.slice(2)) for (let pair = 1; pair <= 6; pair++) {
    const order = pair % 2 ? [['as-served', ''], ['with-css', process.env.PROBE_CSS]] : [['with-css', process.env.PROBE_CSS], ['as-served', '']];
    for (const [variant, css] of order) {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, timezoneId: 'UTC' });
      const page = await context.newPage();
      await page.goto(url, { waitUntil: 'networkidle' });
      if (css) await page.addStyleTag({ content: css });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(2500);
      const r = await page.evaluate(async (ms) => {
        const max = document.documentElement.scrollHeight - innerHeight;
        let frames = 0, worst = 0, drops = 0, last = performance.now();
        const start = last;
        await new Promise((done) => {
          const step = (now) => {
            const gap = now - last; frames++; worst = Math.max(worst, gap); if (gap > 33) drops++; last = now;
            const k = Math.min(1, (now - start) / ms);
            scrollTo(0, max * (k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2));
            if (k < 1) requestAnimationFrame(step); else done();
          };
          requestAnimationFrame(step);
        });
        return { fps: +(frames / ((performance.now() - start) / 1000)).toFixed(1), worstMs: Math.round(worst), drops };
      }, 12000);
      console.log(JSON.stringify({ ab: true, url, variant, pair, ...r }));
      await context.close();
    }
  }
  await browser.close();
  process.exit(0);
}
// PROBE_CSS, when set, runs each URL a second time with that style added: a test of one cause, the page unchanged.
const variants = [['as-served', ''], ...(process.env.PROBE_CSS ? [['with-css', process.env.PROBE_CSS]] : [])];
for (const url of process.argv.slice(2)) for (const [variant, css] of variants) {
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    for (let run = 1; run <= 3; run++) {
      const context = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, timezoneId: 'UTC' });
      const page = await context.newPage();
      await page.goto(url, { waitUntil: 'networkidle' });
      if (css) await page.addStyleTag({ content: css });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(2500);
      const r = await page.evaluate(async (ms) => {
        const loafs = [];
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) loafs.push({
            start: Math.round(e.startTime), dur: Math.round(e.duration), blocking: Math.round(e.blockingDuration ?? 0),
            renderMs: Math.round(e.startTime + e.duration - (e.renderStart || e.startTime)),
            styleLayoutMs: Math.round(e.startTime + e.duration - (e.styleAndLayoutStart || e.startTime + e.duration)),
            scripts: (e.scripts ?? []).map((s) => ({ src: String(s.sourceURL || '').replace(location.origin, '').slice(0, 90), fn: s.sourceFunctionName, invoker: String(s.invoker || '').slice(0, 80), type: s.invokerType, ms: Math.round(s.duration), forcedLayoutMs: Math.round(s.forcedStyleAndLayoutDuration ?? 0) })),
          });
        }).observe({ type: 'long-animation-frame', buffered: false });
        const where = () => {
          const el = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
          const sec = el?.closest('section, figure, [id], footer, header');
          return sec ? `${sec.tagName.toLowerCase()}${sec.id ? '#' + sec.id : ''}.${String(sec.className || '').split(' ').slice(0, 2).join('.')}` : '?';
        };
        const max = document.documentElement.scrollHeight - innerHeight;
        let frames = 0, worst = 0, last = performance.now();
        const start = last, slow = [];
        await new Promise((done) => {
          const step = (now) => {
            const gap = now - last;
            frames++; worst = Math.max(worst, gap); last = now;
            if (gap > 33) slow.push({ at: Math.round(now), gapMs: Math.round(gap), scrollY: Math.round(scrollY), mid: where() });
            const k = Math.min(1, (now - start) / ms);
            const e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
            scrollTo(0, max * e);
            if (k < 1) requestAnimationFrame(step); else done();
          };
          requestAnimationFrame(step);
        });
        await new Promise((r) => setTimeout(r, 300));
        return { fps: +(frames / ((performance.now() - start) / 1000)).toFixed(1), worstMs: Math.round(worst), height: max + innerHeight, slow, loafs: loafs.filter((l) => l.dur > 40) };
      }, 12000);
      console.log(JSON.stringify({ url, variant, w, run, ...r }));
      await context.close();
    }
  }
}
await browser.close();
