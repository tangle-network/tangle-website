// Proof only (never on a branch): before/after of /benchmarks' pass-rate figure, printed as gzip+base64 between markers
// so the gate log carries the files back. Before = the last production deployment before #817 (b4faee11); after = served.
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
import fs from 'node:fs/promises';
const { chromium } = createRequire(new URL('./examples-typecheck/package.json', import.meta.url))('playwright');

const sites = { before: 'https://a4d36d99.tangle-website.pages.dev/benchmarks', after: 'https://tangle.tools/benchmarks' };
const emit = (name, bytes) => {
  const body = gzipSync(bytes, { level: 9 }).toString('base64');
  console.log(`=====BEGIN ${name} ${bytes.length}=====`);
  for (let i = 0; i < body.length; i += 76) console.log(body.slice(i, i + 76));
  console.log(`=====END ${name}=====`);
};

const browser = await chromium.launch();
for (const [when, url] of Object.entries(sites)) {
  for (const width of [1440, 390]) {
    const video = when === 'after' && width === 1440 ? { dir: '/tmp/proof-video', size: { width: 960, height: 600 } } : undefined;
    const context = await browser.newContext({ viewport: { width, height: width === 1440 ? 900 : 844 }, deviceScaleFactor: 1, ...(video && { recordVideo: video }) });
    const page = await context.newPage();
    await page.goto(url, { waitUntil: 'networkidle' });
    const figure = page.locator('section.chart', { has: page.locator('h2', { hasText: 'Runs that passed their checks' }) });
    if (video) {
      await page.waitForTimeout(800);
      await figure.scrollIntoViewIfNeeded();
      await page.mouse.wheel(0, 120);
      await page.waitForTimeout(2500);
    }
    emit(`${when}-${width}.png`, await figure.screenshot({ type: 'png' }));
    console.log(`TEXT ${when}-${width}: ${(await figure.innerText()).replace(/\s+/g, ' ').slice(0, 600)}`);
    const recorded = video ? page.video() : null;
    await context.close();
    if (recorded) emit('after-1440.webm', await fs.readFile(await recorded.path()));
  }
}
await browser.close();
// The release check's input, before (no route yet) and after.
for (const [when, url] of [['before', 'https://a4d36d99.tangle-website.pages.dev/benchmarks/pass-rates.json'], ['after', 'https://tangle.tools/benchmarks/pass-rates.json']]) {
  const served = await fetch(url);
  console.log(`JSON ${when} pass-rates.json ${served.status} ${served.headers.get('content-type')}: ${(await served.text()).slice(0, 2000)}`);
}
