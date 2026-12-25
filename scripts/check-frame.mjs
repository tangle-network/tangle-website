// The site frame check: every route in the sitemap keeps home's header, starts its first heading on the logo's
// left edge, never scrolls sideways, and sits on the ground it declares (BaseLayout: white, or the blog's paper). Moving between two tangle.tools pages should
// change only the content (Drew, 16 Dec: "when you click on benchmarks or some others it moves entirely to left").
//
//   node scripts/check-frame.mjs [base-url]          default http://127.0.0.1:4321 (astro preview)
//
// FRAME_WIDTHS (default 1440,1280,1024,768,390), FRAME_ROUTES (comma-separated paths instead of the sitemap) and
// FRAME_OUT (a directory for frame.json) narrow or keep a run. Playwright is owned by examples-typecheck, as for
// example-editor.test.mjs; PLAYWRIGHT_MODULE and CHROME_PATH point a run at another install and browser.
import { measureCharts, chartFailures } from './chart-frame.mjs';
import { createRequire } from 'node:module';
import fs from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const { chromium } = process.env.PLAYWRIGHT_MODULE
  ? await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href)
  : createRequire(new URL('./examples-typecheck/package.json', import.meta.url))('playwright');
const base = new URL(process.argv[2] ?? 'http://127.0.0.1:4321').origin;
const widths = (process.env.FRAME_WIDTHS ?? '1440,1280,1024,768,390').split(',').map(Number);
const GROUNDS = { light: 'rgb(255, 255, 255)', paper: 'rgb(250, 249, 245)', dark: 'rgb(6, 7, 13)' };
const HEADING_TOLERANCE = 2;
const HEADER_TOLERANCE = 1;

// The sitemap lists every indexable route. A local preview can
// still be starting, so the first read retries for 30 s.
async function sitemapRoutes() {
  const read = async (url, deadline = 0) => {
    for (;;) {
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
        if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
        return [...(await response.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => new URL(match[1]).pathname);
      } catch (error) {
        if (Date.now() >= deadline) throw error;
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }
  };
  const sitemaps = await read(`${base}/sitemap-index.xml`, Date.now() + 30000);
  return [...new Set((await Promise.all(sitemaps.map(path => read(base + path)))).flat())].sort();
}

const routes = process.env.FRAME_ROUTES ? process.env.FRAME_ROUTES.split(',') : await sitemapRoutes();
if (!routes.includes('/')) routes.unshift('/');

// Runs in the page. The header is the first <header> or <nav> in the document: home and every other page must
// render the same one. Its items are the visible links and buttons, by label and left edge. The first heading is
// main's first h1 (else its first h2), measured at its text, so padding or centring inside the box still counts.
function measure() {
  const visible = element => element.checkVisibility() && element.getBoundingClientRect().width > 0;
  const header = document.querySelector('header, nav');
  const items = header ? [...header.querySelectorAll('a, button')].filter(visible).map(element => ({
    label: (element.textContent.trim() || element.getAttribute('aria-label') || '').replace(/\s+/g, ' '),
    left: Math.round(element.getBoundingClientRect().left),
  })) : [];
  const scope = document.querySelector('main') ?? document.body;
  const heading = [...scope.querySelectorAll('h1')].find(visible) ?? [...scope.querySelectorAll('h2')].find(visible);
  let headingLeft = null;
  if (heading) {
    const range = document.createRange();
    range.selectNodeContents(heading);
    headingLeft = Math.round(range.getBoundingClientRect().left * 10) / 10;
  }
  // The colour under the heading: its first ancestor with an opaque background colour.
  let ground = null;
  for (let element = heading; element && !ground; element = element.parentElement) {
    const colour = getComputedStyle(element).backgroundColor;
    if (!/^rgba\(.*,\s*0\)$|^transparent$/.test(colour)) ground = colour;
  }
  return {
    items,
    logoLeft: items[0]?.left ?? null,
    heading: heading ? { tag: heading.tagName.toLowerCase(), text: heading.textContent.trim().replace(/\s+/g, ' ').slice(0, 60), left: headingLeft,
      size: getComputedStyle(heading).fontSize, weight: getComputedStyle(heading).fontWeight } : null,
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    declared: document.body.classList.contains('page-blog') ? 'paper' : document.documentElement.dataset.ground ?? null,
    body: getComputedStyle(document.body).backgroundColor,
    ground: ground ?? getComputedStyle(document.body).backgroundColor,
  };
}

const browser = await chromium.launch({ headless: true, ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}) });
const results = [];
const failures = [];
for (const width of widths) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, ...(width <= 680 ? { isMobile: true, hasTouch: true } : {}) });
  // A load that errors (a busy preview, a dropped connection) is tried once more before it counts as a failure.
  const visit = async (route, attempt = 1) => {
    const page = await context.newPage();
    try {
      const response = await page.goto(base + route, { waitUntil: 'load', timeout: 60000 });
      if (!response?.ok()) return { route, width, error: `HTTP ${response?.status()}` };
      // A meta refresh can replace the original document while its FontFaceSet is still pending.
      // Wait in the active document so a redirect and a slow font both have a bounded outcome.
      await page.waitForFunction(() => !document.querySelector('meta[http-equiv="refresh" i]') &&
        document.readyState === 'complete' && document.fonts.status === 'loaded', null, { timeout: 15000 });
      await page.waitForTimeout(300);
      return { route, width, ...(await page.evaluate(measure)), charts: await page.evaluate(measureCharts) };
    } catch (error) {
      if (attempt < 2) return visit(route, attempt + 1);
      return { route, width, error: String(error).split('\n')[0] };
    } finally {
      await page.close();
    }
  };
  const home = await visit('/');
  results.push(home);
  const rest = routes.filter(route => route !== '/');
  for (let index = 0; index < rest.length; index += 6) results.push(...(await Promise.all(rest.slice(index, index + 6).map(visit))));
  await context.close();

  for (const page of results.filter(result => result.width === width)) {
    const fail = message => failures.push({ route: page.route, width, message });
    if (page.error) { fail(page.error); continue; }
    if (home.error) { fail(`home did not load (${home.error}), so nothing can be compared with it`); continue; }
    const labels = page.items.map(item => item.label).join(' | ');
    const homeLabels = home.items.map(item => item.label).join(' | ');
    if (labels !== homeLabels) fail(`header reads "${labels}", home reads "${homeLabels}"`);
    else {
      const moved = page.items.filter((item, index) => Math.abs(item.left - home.items[index].left) > HEADER_TOLERANCE);
      if (moved.length) fail(`header items moved from home's positions: ${moved.map(item => `${item.label} at ${item.left}`).join(', ')}`);
    }
    if (!page.heading) fail('no visible h1 or h2 in main');
    else if (page.logoLeft === null || Math.abs(page.heading.left - page.logoLeft) > HEADING_TOLERANCE) {
      fail(`first ${page.heading.tag} "${page.heading.text}" starts at ${page.heading.left}, the logo at ${page.logoLeft}`);
    }
    if (page.overflow > 1) fail(`scrolls sideways by ${page.overflow} px`);
    for (const message of chartFailures(page.charts)) fail(message);
    const ground = GROUNDS[page.declared];
    if (page.body !== ground) fail(`body background ${page.body}, its ${page.declared} ground is ${ground}`);
    else if (page.ground !== ground) fail(`the first heading sits on ${page.ground}, its ${page.declared} ground is ${ground}`);
  }
}
await browser.close();

if (process.env.FRAME_OUT) {
  await fs.mkdir(process.env.FRAME_OUT, { recursive: true });
  await fs.writeFile(join(process.env.FRAME_OUT, 'frame.json'), `${JSON.stringify({ base, widths, results, failures }, null, 1)}\n`);
}
const failedRoutes = new Set(failures.map(failure => failure.route));
for (const failure of failures) console.error(`${failure.width} ${failure.route}: ${failure.message}`);
console.log(`check:frame ${failures.length ? 'FAILED' : 'ok'}: ${routes.length} routes at ${widths.join(', ')} px, ${failures.length} failures on ${failedRoutes.size} routes`);
process.exit(failures.length ? 1 : 0);
