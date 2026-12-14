// Proof-only capture of the new post at desktop and phone width; never merged.
import { createRequire } from 'node:module';
const require = createRequire(new URL('./examples-typecheck/package.json', import.meta.url));
const { chromium } = require('playwright');
const url = 'http://127.0.0.1:4321/blog/your-agent-doesnt-need-to-hold-the-key/';
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
for (const [w, h, name] of [[1440, 900, 'desk'], [390, 844, 'phone']]) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  const res = await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);
  const playTry = await page.evaluate(async () => { const v = document.querySelector('video'); if (!v) return 'no video'; try { await v.play(); await new Promise((r) => setTimeout(r, 1500)); return `played paused=${v.paused} t=${v.currentTime.toFixed(2)}`; } catch (e) { return 'play() rejected: ' + e; } });
  console.log(`PLAY ${name} ${playTry}`);
  const first = await page.screenshot({ type: 'jpeg', quality: 70 });
  const full = await page.screenshot({ type: 'jpeg', quality: 50, fullPage: true });
  const facts = await page.evaluate(() => {
    const v = document.querySelector('video');
    const img = [...document.querySelectorAll('img')].find((i) => i.src.includes('diagram'));
    return {
      overflowX: document.documentElement.scrollWidth - window.innerWidth,
      height: document.documentElement.scrollHeight,
      video: v ? { paused: v.paused, readyState: v.readyState, currentTime: v.currentTime, width: v.clientWidth } : null,
      diagram: img ? { loaded: img.complete && img.naturalWidth > 0, width: img.clientWidth } : null,
      h1: document.querySelector('h1')?.textContent?.trim(),
      videoTag: v ? v.outerHTML.slice(0, 400) : null,
      videoProps: v ? { muted: v.muted, autoplay: v.autoplay, loop: v.loop, poster: v.poster } : null,
    };
  });
  console.log(`FACTS ${name} status=${res.status()} ${JSON.stringify(facts)} errors=${JSON.stringify(errors)}`);
  console.log(`SHOT ${name}-first ${first.toString('base64')}`);
  console.log(`SHOT ${name}-full ${full.toString('base64')}`);
  await page.close();
}
await browser.close();
