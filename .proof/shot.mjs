// Screenshot /benchmarks/'s headline strip and method note, and save their text, at desktop and phone width.
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

// Playwright sits beside the repo (shot.sh), and an ES module ignores NODE_PATH.
const { chromium } = createRequire(`${process.env.PW_DIR}/`)('playwright');

const [label, out] = process.argv.slice(2);
// The run image's Chromium (shot.sh finds it on PATH); Playwright's own headless shell is not in the box.
const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
for (const [name, width] of [['1440', 1440], ['390', 390]]) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  await page.goto('http://localhost:4321/benchmarks/', { waitUntil: 'networkidle' });
  const strip = page.locator('.bench-stats').first();
  await strip.screenshot({ path: `${out}/${label}-headline-${name}.png` });
  if (name === '1440') {
    writeFileSync(`${out}/${label}-headline.txt`, `${await strip.innerText()}\n`);
    const method = page.locator('details.method, .method').last();
    const text = await page.evaluate(() => [...document.querySelectorAll('p')].map((p) => p.innerText).filter((t) => /test account/.test(t)).join('\n\n'));
    writeFileSync(`${out}/${label}-method.txt`, `${text}\n`);
    await method.screenshot({ path: `${out}/${label}-method-${name}.png` }).catch(() => {});
  }
  await page.close();
}
// The after page as a reader sees it: the headline, each hint's all-hosts label, then the method note that explains it.
if (label === 'after') {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, recordVideo: { dir: out, size: { width: 1440, height: 900 } } });
  const page = await context.newPage();
  await page.goto('http://localhost:4321/benchmarks/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  for (const metric of await page.locator('.bench-stats > *').all()) { await metric.hover(); await page.waitForTimeout(400); }
  const note = page.getByText('Placement puts this test account', { exact: false }).first();
  const details = page.locator('details.method').filter({ has: note });
  if (await details.count()) await details.first().locator('summary').click().catch(() => {});
  await note.scrollIntoViewIfNeeded().catch(() => {});
  await page.waitForTimeout(3000);
  const video = page.video();
  await context.close();
  if (video) await video.saveAs(`${out}/after-flow.webm`);
}
await browser.close();
console.log(`shot ${label}`);
