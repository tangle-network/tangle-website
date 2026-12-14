// Render each candidate (<article class="v" id="cNN">) of a round file at 1440 and 390 and print
// each screenshot as base64 between markers, so a gate log carries the pictures back.
// usage: node render.mjs <round.html> [exe]
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');
const file = resolve(process.argv[2]);
const exe = process.argv[3] || process.env.CHROME || undefined;
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
for (const width of [1440, 390]) {
  const page = await browser.newPage({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
  await page.goto(pathToFileURL(file).href, { waitUntil: 'networkidle' }).catch(() => {});
  await page.evaluate(() => document.fonts.ready);
  const ids = await page.$$eval('article.v', (els) => els.map((e) => e.id));
  for (const id of ids) {
    const buf = await (await page.$('#' + id)).screenshot({ type: 'jpeg', quality: 72 });
    console.log(`IMG ${id} ${width} ${buf.length}`);
    console.log(buf.toString('base64'));
    console.log('END');
  }
  await page.close();
}
await browser.close();
