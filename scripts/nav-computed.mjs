// Proof only (never merged): the nav's computed backdrop-filter and background in Chromium and WebKit, per URL.
// Usage: node scripts/nav-computed.mjs <url> [url...]
import { createRequire } from 'node:module';

const { chromium, webkit } = createRequire(new URL('./examples-typecheck/package.json', import.meta.url))('playwright');
for (const [name, engine] of [['chromium', chromium], ['webkit', webkit]]) {
  const browser = await engine.launch();
  for (const url of process.argv.slice(2)) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(url, { waitUntil: 'load' });
    const s = await page.evaluate(() => {
      const nav = document.querySelector('.site-nav-shell .mk-nav');
      if (!nav) return null;
      const c = getComputedStyle(nav);
      return { backdropFilter: c.backdropFilter, webkitBackdropFilter: c.webkitBackdropFilter, background: c.backgroundColor };
    });
    console.log(JSON.stringify({ engine: name, url, ...s }));
    await page.close();
  }
  await browser.close();
}
