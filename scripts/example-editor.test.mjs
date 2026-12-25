// What a visitor does on the built site, in four browsers at once: open, choose, run and copy an example, go Back,
// and use the homepage's and the pricing page's controls. Playwright is owned by examples-typecheck.
//
//   node scripts/example-editor.test.mjs [base-url]     default http://127.0.0.1:4321 (astro preview)
//
// EDITOR_EVIDENCE_DIR keeps results.json and a picture of every browser that failed.
import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const { chromium, firefox, webkit } = createRequire(new URL('./examples-typecheck/package.json', import.meta.url))('playwright');
const root = new URL('../', import.meta.url);
const base = new URL(process.argv[2] ?? 'http://127.0.0.1:4321').origin;
const out = process.env.EDITOR_EVIDENCE_DIR ?? await fs.mkdtemp(join(tmpdir(), 'tangle-editor-'));
await fs.mkdir(out, { recursive: true });
const source = await fs.readFile(new URL('src/examples/sandboxes/fix-a-test.mts', root), 'utf8');

// A local preview can still be starting.
for (const end = Date.now() + 30000; ; await new Promise(resolve => setTimeout(resolve, 500))) {
  if (await fetch(base).then(response => response.ok, () => false)) break;
  if (Date.now() > end) throw new Error(`${base} does not answer`);
}

const failures = [];
const seconds = {};
async function visit(name, engine, width, height) {
  const phone = width < 680;
  const browser = await engine.launch();
  const context = await browser.newContext({
    viewport: { width, height }, isMobile: phone, hasTouch: phone, reducedMotion: 'reduce',
    ...(engine === chromium ? { permissions: ['clipboard-read', 'clipboard-write'] } : {}),
  });
  // Only the site itself is under test: measurement scripts and other hosts get an empty answer.
  await context.route(url => url.origin !== base, route => route.fulfill({ status: 200, body: '' }));
  context.setDefaultTimeout(60000); // A busy machine took five times as long as a quiet one.
  const page = await context.newPage();
  const check = (ok, message) => { if (!ok) failures.push({ browser: name, message }); };
  page.on('pageerror', error => check(false, `page error on ${page.url()}: ${error.message}`));
  const waiting = new Set();
  page.on('request', request => waiting.add(request));
  for (const end of ['requestfinished', 'requestfailed']) page.on(end, request => waiting.delete(request));
  const started = Date.now();
  try {
    await steps({ name, page, phone, check, waiting, clipboard: engine === chromium });
  } catch (error) {
    check(false, error.message.split('\n').slice(0, 3).join(' '));
    await page.screenshot({ path: join(out, `${name}.png`) }).catch(() => {});
  }
  seconds[name] = Math.round((Date.now() - started) / 1000);
  await browser.close();
}

async function steps({ name, page, phone, check, waiting, clipboard }) {
  // Firefox once got a page but never its styles, while three browsers opened it from the same server (publish
  // 51841576684). Like check-frame, open such a page again, twice at most, and say what it was waiting for.
  const go = async path => {
    for (let attempt = 1; ; attempt += 1) {
      waiting.clear();
      try { return await page.goto(base + path, { waitUntil: 'domcontentloaded', timeout: 20000 }); } catch (error) {
        if (attempt === 3) throw error;
        console.warn(`${name}: opens ${path} again; it still waited for ${[...waiting].map(request => request.url().replace(base, '')).join(' ') || 'nothing'}`);
      }
    }
  };
  // Bring an island into view and wait until its controls work.
  const ready = async selector => {
    const part = page.locator(selector).first();
    await part.scrollIntoViewIfNeeded();
    await page.waitForFunction(css => {
      const node = document.querySelector(css), island = node.closest('astro-island') ?? node.querySelector('astro-island');
      return !island?.hasAttribute('ssr');
    }, selector);
    return part;
  };

  // Examples: choose one, go Back, run it, read its result, copy its source.
  await go('/examples/');
  const library = await ready('.company-examples');
  const file = id => page.getByRole('region', { name: `${id} source`, exact: true });
  const choose = async title => {
    await library.getByRole('button', { name: /^Example,/ }).click();
    await page.getByRole('menuitemradio', { name: title, exact: true }).click();
  };
  await file('fix-a-test.mts').waitFor();
  await choose('Crunch a CSV in Python');
  await file('python-csv.mts').waitFor();
  await page.goBack();
  await file('fix-a-test.mts').waitFor();
  await go('/examples/?example=sandboxes/fix-a-test');
  await ready('.company-examples');
  await library.getByRole('button', { name: 'Play the recorded run' }).click();
  await library.locator('.qs-main[data-state="ended"]').waitFor();
  const tests = library.locator('.qs-feed details').filter({ hasText: '9 tests passed' });
  await tests.locator('summary').click();
  check(/# pass 9\s+# fail 0/.test(await tests.innerText()), 'the run ends with its recorded test result');
  await library.getByRole('button', { name: 'Copy file', exact: true }).click();
  await library.getByRole('button', { name: 'Copied', exact: true }).waitFor();
  if (clipboard) check(await page.evaluate(() => navigator.clipboard.readText()) === source, 'Copy gives the whole file');

  // Every example opens with its source, and with its recorded run when it has one.
  if (name === 'desktop') {
    const { subjects } = await (await fetch(`${base}/examples.json`)).json();
    for (const { id: topic, label, ideas } of subjects) {
      await library.getByRole('navigation', { name: 'Example topics' }).getByRole('button', { name: label, exact: true }).click();
      for (const { id, title, filename, provider, run } of ideas) {
        if (provider) await library.getByRole('radio', { name: provider.name, exact: true }).click();
        if (!provider || ideas.filter(other => other.provider?.name === provider.name).length > 1) await choose(title);
        await file(filename ?? `${id}.mts`).waitFor();
        await library.locator(`.qs-main[data-state="${run ? 'ended' : 'source'}"]`).waitFor();
        check(new URL(page.url()).searchParams.get('example') === `${topic}/${id}`, `${topic}/${id} has its own address`);
      }
    }
  }

  // Homepage: the menu, the prompt box, the code builder, the bill and the app map answer.
  await go('/');
  await page.locator('header summary', { hasText: phone ? /^Menu$/ : /^Products$/ }).click();
  await page.locator('header').getByRole('link', { name: /^Router/ }).first().waitFor();
  await page.keyboard.press('Escape');
  await ready('.hero');
  await page.locator('.hero').getByRole('button', { name: 'Underwrite legal claims' }).click();
  await page.locator('.hero-pic[data-scene="claims"]').first().waitFor();
  const code = await ready('#code');
  await code.getByRole('combobox', { name: 'Agent', exact: true }).click();
  await page.getByRole('option', { name: 'OpenCode' }).click();
  await code.locator('.sc-code', { hasText: 'type: "opencode"' }).waitFor();
  const bill = await ready('#pricing');
  await bill.getByRole('radio', { name: '$5', exact: true }).click();
  await bill.getByText('Stopped at your $5 limit').waitFor();
  const map = page.locator('#integrations');
  await map.locator('[data-provider="figma"]').click();
  check((await map.locator('#hub-chosen .setup').getAttribute('href')).endsWith('/app/integrations?connect=figma'), 'the map sets up the chosen app');

  // Pricing: the estimate follows the fields, and its tables stay in place while someone types.
  await go('/pricing/');
  const estimate = await ready('#estimate .est');
  const total = estimate.locator('.est-total b');
  const hours = estimate.getByRole('spinbutton', { name: 'Hours per day' });
  const places = () => estimate.evaluate(node => [...node.querySelectorAll('.est-stage, .est-bill, .est-providers, th')]
    .map(cell => cell.getBoundingClientRect()).filter(box => box.width)
    .map(({ x, y, width, height }) => [x, Math.round(y + scrollY), width, height].join()).join(' '));
  const before = await total.innerText(), still = await places();
  await hours.fill('');
  check(await total.innerText() === '—' && await places() === still, 'an empty field moves the price tables');
  await hours.fill('4.5');
  check(!['—', before].includes(await total.innerText()) && await places() === still, 'half a day gets its own price in the same place');
  const cut = await estimate.locator('.est-total b, td[data-align="end"]').evaluateAll(cells => cells.some(cell => cell.scrollWidth > cell.clientWidth + 1));
  check(!cut, 'a price is cut off');
}

await Promise.all([
  visit('desktop', chromium, 1440, 900),
  visit('phone', chromium, 390, 844),
  visit('firefox', firefox, 1280, 900),
  visit('webkit-phone', webkit, 390, 844),
]);
await fs.writeFile(join(out, 'results.json'), JSON.stringify({ base, seconds, failures }, null, 2));
for (const { browser, message } of failures) console.error(`${browser}: ${message}`);
console.log(`check:editor ${failures.length ? 'FAILED' : 'ok'}: ${JSON.stringify(seconds)} s, ${failures.length} failures`);
process.exit(failures.length ? 1 : 0);
