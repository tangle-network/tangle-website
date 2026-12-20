// Exercises the built page or the served website; Playwright is owned by examples-typecheck.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
const { chromium, webkit } = createRequire(new URL('./examples-typecheck/package.json', import.meta.url))('playwright');
import fs from 'node:fs/promises';
const ROOT = fileURLToPath(new URL('../', import.meta.url));
const out = process.env.EDITOR_EVIDENCE_DIR ?? await fs.mkdtemp(join(tmpdir(), 'tangle-editor-'));
const base = new URL(process.argv[2] ?? 'http://127.0.0.1:4321').origin;
await fs.mkdir(out, { recursive: true });
const home = `${base}/`;
const library = `${base}/examples/#quickstart-title`;
const directExample = `${base}/examples/?example=sandboxes/fix-a-test#quickstart-title`;
const expectedRevision = process.env.TANGLE_BUILD_REVISION;
// Pages can switch version.json before the unmodified public document URLs reach the new release.
async function waitForDocument(url) {
  let observed = 'unavailable';
  const deadline = Date.now() + (expectedRevision ? 150_000 : 10_000);
  do {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
      const html = await response.text();
      observed = response.ok ? html.match(/<html\b[^>]*\bdata-build-revision="([^"]+)"/)?.[1] ?? 'unversioned' : `HTTP ${response.status}`;
      if (response.ok && (!expectedRevision || observed === expectedRevision)) return;
    } catch (error) { observed = String(error); }
    await wait(expectedRevision ? 5000 : 100);
  } while (Date.now() < deadline);
  throw new Error(`Expected ${expectedRevision ?? 'a ready document'} at ${url}, received ${observed}`);
}
await Promise.all([home, library, directExample, base + '/pricing/'].map(waitForDocument));
// The browser's connection can still reach an edge serving the previous release after fetch saw the new one
// (d298c09, 14 Dec: fetch matched, the page read 2a3c2fd). Reload until the browser sees it, within the same bound.
// A retry reloads: both URLs end in a fragment, so going to the URL the page is already on is a same-document
// fragment navigation that fetches nothing (bf2882f, 15 Dec: the page kept 920af71 for all 150 s).
async function visit(page, url) {
  const deadline = Date.now() + (expectedRevision ? 150_000 : 0);
  for (let attempt = 0; ; attempt += 1) {
    if (attempt === 0) await page.goto(url, { waitUntil: 'domcontentloaded' });
    else await page.reload({ waitUntil: 'domcontentloaded' });
    const served = await page.locator('html').getAttribute('data-build-revision');
    if (!expectedRevision || served === expectedRevision || Date.now() >= deadline) {
      if (expectedRevision) assert.equal(served, expectedRevision, url);
      return;
    }
    await wait(5000);
  }
}
// A just-deployed document can name a script that the edge answering the next request does not hold yet: the island
// then never hydrates on that load (13d0499, 18 Dec: desktop, the first case, lost CompanyExamples.js and waited out
// its 30 s; the three cases after it and a rerun twelve minutes later all passed). Reload within visit's bound.
async function hydrated(page, url, show, ready) {
  const deadline = Date.now() + (expectedRevision ? 150_000 : 0);
  for (;;) {
    const late = Date.now() >= deadline;
    await show();
    try { await page.waitForFunction(ready, null, { timeout: late ? 30_000 : 15_000 }); return; }
    catch (error) { if (late) throw error; }
    await visit(page, url);
  }
}
const read = async key => JSON.parse(await fs.readFile(`${ROOT}src/data/runs/${key}.json`, 'utf8'));
const source = await fs.readFile(join(ROOT, 'src/examples/sandboxes/fix-a-test.mts'), 'utf8');
const record = await read('sandboxes/fix-a-test');
const report = { cases: [], failures: [], quality: 'UNREVIEWED: render inspection is separate from functional checks' };
const check = (ok, message, item) => { if (!ok) report.failures.push({ case: item.name, message }); };
for (const [name, engine, width, height] of [['desktop', chromium, 1440, 900], ['phone', chromium, 390, 844], ['narrow', chromium, 320, 740], ['webkit-phone', webkit, 390, 844]]) {
  const browser = await engine.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width, height }, acceptDownloads: true,
    ...(width <= 680 ? { isMobile: true, hasTouch: true } : {}),
    ...(engine === chromium ? { permissions: ['clipboard-read', 'clipboard-write'] } : {}),
    ...(name === 'phone' ? { recordVideo: { dir: `${out}/video`, size: { width, height } } } : {}) });
  await context.route('**/*', route => ['GET', 'HEAD', 'OPTIONS'].includes(route.request().method()) ? route.continue() : route.abort());
  const page = await context.newPage(), errors = [], requestFailures = [], item = { name, width, height, errors, requestFailures, errorDetails: [] };
  report.cases.push(item);
  page.on('pageerror', error => { errors.push(String(error)); item.errorDetails.push({ message: String(error), stack: error.stack, at: Date.now() }); });
  page.on('requestfailed', request => requestFailures.push({ url: request.url(), method: request.method(), type: request.resourceType(), error: request.failure()?.errorText, at: Date.now() }));
  try {
    await visit(page, library);
    const editor = page.locator('#quickstart .qs-editor'), main = editor.locator('.qs-main'), output = editor.locator('.qs-feed');
    // Keep the replay visible after a click retries with scrollIntoView and smooth page scrolling.
    const settle = () => editor.evaluate(root => root.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await hydrated(page, library, async () => { await editor.waitFor(); await editor.scrollIntoViewIfNeeded(); },
      () => !document.querySelector('.qs-editor')?.closest('astro-island')?.hasAttribute('ssr'));
    check(await editor.getByRole('button', { name: /^Example,/ }).count() === 1, 'One example picker in the shared workbench', item);
    item.initial = await editor.evaluate(root => ({ overflow: document.documentElement.scrollWidth - innerWidth, codeSize: getComputedStyle(root.querySelector('.qs-code code')).fontSize }));
    check(item.initial.overflow <= 1, 'The editor must not widen the page', item);
    if (width <= 680) check(item.initial.codeSize === '14px', 'Phone code size', item);
    await settle();
    await editor.locator('.qs-main[data-state="running"]').waitFor();
    check(await editor.locator('[role=slider],input[type=range],.qs-progress').count() === 0, 'The editor has no seek control', item);
    await output.getByText(/client\.create/).first().waitFor();
    await editor.getByRole('button', { name: 'Pause the recorded run' }).click();
    const controls = page.locator('.company-examples');
    const heading = page.locator('#quickstart-title'), guide = page.locator('.quickstart-link[aria-label]');
    const title = await heading.innerText();
    check(title === 'Code examples', 'The editor has one stable heading', item);
    const group = controls.getByRole('navigation', { name: 'Example topics' });
    const selectedFile = (id, filename = id + '.mts') => editor.getByRole('region', { name: `${filename} source`, exact: true });
    const providerRail = editor.getByRole('radiogroup', { name: 'Sandbox provider' });
    const transcript = () => output.textContent();
    const picker = controls.getByRole('button', { name: /^Example,/ });
    const menu = page.getByRole('menu', { name: /^Example,/ });
    const chooseExample = async title => {
      await picker.click();
      await menu.getByRole('menuitemradio', { name: title, exact: true }).click();
      await menu.waitFor({ state: 'hidden' });
    };
    const lastStepGap = await output.evaluate(pane => {
      const last = [...pane.querySelectorAll('[data-timeline-step]')].at(-1);
      return last ? pane.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom : Infinity;
    });
    check(lastStepGap >= 0 && lastStepGap < 24, 'The first activity sits at the bottom of the stream', item);
    await picker.evaluate(button => button.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const pagePosition = () => page.evaluate(() => [Math.round(scrollY), document.documentElement.scrollHeight]);
    const beforeMenu = await pagePosition();
    if (width <= 680) await picker.tap();
    else await picker.click();
    await menu.waitFor();
    check((await pagePosition()).every((value, index) => Math.abs(value - beforeMenu[index]) <= 1), 'Opening the picker preserves the document position and height', item);
    await page.keyboard.press('Escape');
    await menu.waitFor({ state: 'hidden' });
    const planes = await controls.evaluate(root => ['.qs-source', '.qs-machine'].map(selector => getComputedStyle(root.querySelector(selector)).backgroundColor));
    check(new Set(planes).size === 2 && planes.every(color => color !== 'rgba(0, 0, 0, 0)'), 'Source and output have distinct surfaces', item);
    check(await editor.locator('.qs-actions .qs-run-id, .qs-actions .qs-stamp, .qs-actions .qs-clock').evaluateAll(nodes => nodes.every(node => !node.getClientRects().length)), 'Run metadata does not create a toolbar', item);
    if (name === 'desktop') {
      const sourceEdge = (await editor.locator('.qs-source').boundingBox());
      const resultEdge = (await editor.locator('.qs-machine').boundingBox());
      check(Math.abs(sourceEdge.y + sourceEdge.height - resultEdge.y - resultEdge.height) <= 1, 'Source and output end together in the desktop editor', item);
      check(sourceEdge.width >= 1.85 * resultEdge.width, 'Source has about twice the width of the trace', item);
      await group.getByRole('button', { name: 'Providers', exact: true }).click();
      await selectedFile('any-cloud').waitFor();
      await editor.locator('.qs-main[data-state="running"]').waitFor();
      await page.goBack();
      await selectedFile('fix-a-test').waitFor();
      check(await heading.innerText() === title && (await guide.getAttribute('href')).endsWith('/sandbox/sdk-typescript'), 'Back restores the Sandbox guide without moving the heading', item);
      await page.goForward();
      await selectedFile('any-cloud').waitFor();
      await settle();
      await editor.locator('.qs-main[data-state="running"]').waitFor();
      const position = await pagePosition();
      await providerRail.getByRole('radio', { name: 'Tangle' }).press('ArrowRight');
      await selectedFile('any-cloud-e2b').waitFor();
      check(await providerRail.getByRole('radio', { name: 'E2B' }).evaluate(button => button === document.activeElement), 'Arrow keys keep focus on the chosen provider', item);
      check(Math.abs((await pagePosition())[0] - position[0]) <= 1, 'Keyboard provider selection keeps the page in place', item);
      await group.getByRole('button', { name: 'Sandboxes', exact: true }).click();
      await picker.click();
      const options = menu.getByRole('menuitemradio');
      const sandboxExamples = (await fs.readdir(join(ROOT, 'src/examples/sandboxes'))).filter(name => name.endsWith('.mts')).length;
      check(await options.count() === sandboxExamples, 'All Sandbox examples are available from one picker', item);
      await menu.getByRole('menuitemradio', { name: 'Run a command', exact: true }).focus();
      await page.keyboard.press('ArrowDown');
      await page.waitForFunction(() => document.activeElement?.textContent === 'Crunch a CSV in Python');
      await page.keyboard.press('Enter');
      await selectedFile('python-csv').waitFor();
      await chooseExample('Fix a failing test');
    } else {
      await controls.getByRole('button', { name: /^Topic,/ }).tap();
      await page.getByRole('menuitemradio', { name: 'Providers', exact: true }).tap();
      await selectedFile('any-cloud').waitFor();
      check((await guide.getAttribute('href')).endsWith('/sandbox/other-providers') && (await heading.innerText()) === title, 'Touch topic selection changes only the guide', item);
      await editor.getByRole('button', { name: 'Pause the recorded run' }).tap();
      await providerRail.getByRole('radio', { name: 'Daytona' }).tap();
      await selectedFile('any-cloud-daytona').waitFor();
      await providerRail.getByRole('radio', { name: 'Tangle' }).tap();
      await chooseExample('Time a cold start');
      await selectedFile('time-a-cold-start').waitFor();
    }
    // Hold the real island response so the early-click regression is reproducible on a fast connection too.
    let releaseIsland;
    if (name === 'narrow') {
      const held = new Promise(resolve => { releaseIsland = resolve; });
      await page.route('**/CompanyExamples.*.js', async route => { await held; await route.continue(); }, { times: 1 });
    }
    try {
      await visit(page, directExample);
      if (releaseIsland) {
        check(await editor.locator('.qs-source pre').isVisible(), 'Source remains readable before the island loads', item);
        check(await editor.getByRole('button', { name: 'Play the recorded run' }).isDisabled(), 'Replay must wait for its handler', item);
      }
    } finally { releaseIsland?.(); }
    await settle();
    await editor.locator('.qs-main[data-state="running"]').waitFor();
    await editor.getByRole('button', { name: 'Pause the recorded run', exact: true }).click();
    const paused = await transcript();
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.waitForTimeout(250);
    await settle();
    await page.waitForTimeout(600);
    check(await transcript() === paused && await main.getAttribute('data-state') === 'paused', 'A manual pause survives leaving and returning to the workbench', item);
    await settle();
    await page.screenshot({ path: `${out}/${name}-paused.png` });
    await editor.getByRole('button', { name: 'Resume the recorded run', exact: true }).press('Space');
    await editor.locator('.qs-main[data-state="running"]').waitFor({ timeout: 5000 });
    const recordMs = Math.max(...record.events.map(event => event.atMs + (event.durationMs ?? 0)));
    await main.locator('.qs-band').waitFor();
    const activeLine = await main.locator('.qs-code').getAttribute('data-active-line');
    await output.locator('[data-timeline-step="tool"]').filter({ hasText: new RegExp('Line ' + activeLine + '\\b') }).first().waitFor();
    await editor.locator('.qs-main[data-state="ended"]').waitFor({ timeout: recordMs + 15000 });
    const tests = output.locator('details').filter({ has: page.getByText('9 tests passed', { exact: true }) });
    await tests.locator('summary').click();
    check(await editor.locator('.qs-ret').count() === 6 && /# pass 9\s+# fail 0/.test(await tests.innerText()), 'Source returns and the recorded test result stay inspectable', item);
    check(await editor.locator('.qs-receipt,.qs-patch').count() === 0, 'Company examples omit the full-width receipt and its download control', item);
    check(!/inputTokens|outputTokens|npm notice/.test(await output.innerText()), 'No accounting dumps or stderr notices in output', item);
    await page.screenshot({ path: `${out}/${name}-result.png` });
    check(await output.getByText('View recorded patch', { exact: true }).count() === 0 &&
      !(await transcript()).includes('diff --git '), 'The transcript omits the diff', item);
    if (engine === chromium) {
      await editor.locator('.qs-actions').getByRole('button', { name: 'Copy file', exact: true }).click();
      await editor.locator('.qs-actions').getByRole('button', { name: 'Copied', exact: true }).waitFor();
      check(await page.evaluate(() => navigator.clipboard.readText()) === source, 'Copy must preserve full runnable source', item);
    }
    check((await editor.locator('.qs-feed').innerText()).includes('Find the cause and fix it.') && await editor.locator('.qs-feed [data-timeline-step]').count() >= 5, 'The transcript shows the prompt and each step the agent took', item);
    const scroll = await editor.locator('.qs-code').evaluate(async pane => {
      pane.scrollIntoView({ block: 'center', behavior: 'instant' });
      pane.scrollTop = pane.scrollHeight;
      await new Promise(requestAnimationFrame);
      const lines = [...pane.querySelectorAll('pre > code > span')];
      const last = lines.at(-1).getBoundingClientRect();
      const box = pane.getBoundingClientRect();
      const painted = document.elementFromPoint(box.left + 20, last.top + 3)?.closest('pre');
      const anchors = lines.filter(line => parseFloat(getComputedStyle(line).paddingBottom) > 0)
        .map(line => line.getBoundingClientRect().bottom - parseFloat(getComputedStyle(line).paddingBottom));
      const labels = [...pane.querySelectorAll('.qs-ret')].map(label => label.getBoundingClientRect().top);
      const aligned = anchors.length === labels.length && anchors.every((anchor, i) => Math.abs(anchor - labels[i]) <= 2);
      const visible = last.bottom <= box.bottom + 1 && painted === pane.querySelector('pre');
      pane.scrollTop = 0;
      return { visible, aligned };
    });
    check(scroll.visible && scroll.aligned, 'The final code line paints and inline return labels stay anchored after scrolling to the end', item);
    await editor.locator('.qs-main[data-state="ended"]').waitFor();
    await editor.getByRole('button', { name: 'Replay the recorded run', exact: true }).click();
    await settle();
    await editor.locator('.qs-main[data-state="running"]').waitFor();
    check(await output.locator('[data-timeline-step]').count() < 5, 'Replay restarts the transcript', item);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await editor.locator('.qs-main[data-state="ended"]').waitFor();
    check(await editor.getByRole('button', { name: 'Pause the recorded run', exact: true }).count() === 0, 'Reduced motion must finish without autoplay', item);
    if (name === 'desktop') {
      const catalog = await (await fetch(base + '/examples.json')).json();
      const topicGuides = new Set();
      const titleBounds = await heading.boundingBox();
      for (const subject of catalog.subjects) {
        await group.getByRole('button', { name: subject.label, exact: true }).click();
        const topicHeading = await heading.innerText(), topicGuide = await guide.getAttribute('href');
        check(topicHeading === title && !topicGuides.has(topicGuide), 'Stable heading and distinct documentation for ' + subject.label, item);
        const current = await heading.boundingBox();
        check(current.height === titleBounds.height && current.width === titleBounds.width, 'Stable title size for ' + subject.label, item);
        topicGuides.add(topicGuide);
        if (subject.ideas.every(idea => idea.provider)) {
          const labels = await providerRail.getByRole('radio').allTextContents();
          const expected = [...new Set(subject.ideas.map(idea => idea.provider.name))];
          check(JSON.stringify(labels) === JSON.stringify(expected), 'Every provider has a named tab', item);
          const marks = await providerRail.locator('img').evaluateAll(async images => {
            await Promise.all(images.map(image => image.decode()));
            return images.map(image => image.naturalWidth);
          });
          check(marks.length === expected.length && marks.every(width => width > 0), 'Every provider mark loads', item);
        } else {
          await picker.click();
          const titles = await menu.getByRole('menuitemradio').allTextContents();
          check(titles.length === subject.ideas.length && subject.ideas.every(idea => titles.some(title => title.trim() === idea.title)), 'Every ' + subject.label + ' example has a choice', item);
          await page.keyboard.press('Escape');
          await menu.waitFor({ state: 'hidden' });
        }
        for (const idea of subject.ideas) {
          if (idea.provider) await providerRail.getByRole('radio', { name: idea.provider.name, exact: true }).click();
          if (!idea.provider || subject.ideas.filter(other => other.provider?.name === idea.provider.name).length > 1) await chooseExample(idea.title);
          await selectedFile(idea.id, idea.filename).waitFor();
          const key = subject.id + '/' + idea.id;
          check(new URL(page.url()).searchParams.get('example') === key, 'Shareable selection: ' + key, item);
          if (!idea.run) {
            await editor.locator('.qs-main[data-state="source"]').waitFor();
            check(!await output.isVisible(), 'Source-only examples use the full editor without an empty output pane: ' + key, item);
            check(await editor.locator('.qs-run').count() === 0, 'SDK example has no simulated run: ' + key, item);
            continue;
          }
          await editor.locator('.qs-main[data-state="ended"]').waitFor();
          check(await output.locator('.qs-execution-timeline').count() === 1 &&
            await output.locator('[data-timeline-step]').count() > 0, 'One recorded timeline: ' + key, item);
          if (key === 'sandboxes/python-csv') {
            const csv = await read(key);
            const totals = JSON.parse(csv.events.find(event => event.label === 'box.runCode').result.stdout);
            const rows = await output.getByRole('row').allTextContents();
            check(totals.every(([customer, total]) => rows.includes(customer + total)), 'Recorded CSV totals', item);
          }
          if (key === 'router/list-serving-models') {
            const printed = (await read(key)).events.find(event => event.kind === 'stdout').text.trim();
            const consoleOutput = output.locator('pre[aria-label="Console output"]');
            check((await consoleOutput.innerText()).trim() === printed, 'Router shows the recorded model IDs', item);
          }
          if (key === 'sandboxes/browser-task') {
            const browserRecord = await read(key);
            const headlines = JSON.parse(browserRecord.events.find(event => event.name === 'read').result);
            const transcript = await output.textContent();
            check(headlines.every(title => !transcript.includes(title)), 'Browser transcript excludes external headlines', item);
          }
        }
      }
    }
    // Home shows a recorded terminal. The runnable editor lives at /examples/.
    await visit(page, home);
    // The phone menu contains the header links as well as the four products.
    const phone = width <= 680;
    const menuName = phone ? 'Main menu' : 'Products';
    const trigger = page.locator('header astro-island:not([ssr])').getByRole('button', { name: menuName });
    if (phone) await trigger.tap();
    else await trigger.press('ArrowDown');
    const products = page.getByRole('menu', { name: menuName });
    await products.getByRole('menuitem', { name: /^Sandbox/ }).waitFor();
    for (const label of ['Sandbox', 'Router', 'Disco', 'Intelligence']) {
      const row = products.getByRole('menuitem', { name: new RegExp('^' + label) });
      check(await row.getAttribute('href') === `https://${label.toLowerCase()}.tangle.tools`, label + ' destination', item);
    }
    const benchmarks = phone
      ? products.getByRole('menuitem', { name: 'Benchmarks' })
      : page.locator('header').getByRole('link', { name: 'Benchmarks' });
    check(await benchmarks.getAttribute('href') === '/benchmarks/', 'Benchmarks in the header', item);
    if (!phone) {
      await products.locator('[role=menuitem]:focus').filter({ hasText: 'Sandbox' }).waitFor();
      await page.keyboard.press('ArrowDown');
      await products.locator('[role=menuitem]:focus').filter({ hasText: 'Router' }).waitFor();
    }
    await page.keyboard.press('Escape');
    await products.waitFor({ state: 'hidden' });
    if (!phone) await trigger.and(page.locator(':focus')).waitFor();
    const sections = await page.locator('.receipt section[id]').evaluateAll(nodes =>
      nodes.filter(node => node.hasAttribute('aria-labelledby') || node.hasAttribute('aria-label')).map(node => node.id));
    check(sections.join(',') === 'price-day,agents,terminal,parser,sandbox,program,site-versions,benchmark,integrations,cap-bill,pricing,start',
      'Home sections in reading order', item);
    for (const section of ['#price-day', '#start']) {
      const signup = page.locator(section + ' .cta a[data-cta$="create-account"]');
      const target = new URL(await signup.getAttribute('href'));
      check(await signup.isVisible() && target.origin === 'https://sandbox.tangle.tools' && target.pathname === '/login' &&
        target.searchParams.get('mode') === 'signup' && target.searchParams.get('returnTo') === '/dashboard/new',
        'One signup link to a new sandbox in ' + section, item);
    }
    const bill = page.locator('#price-day');
    const quantity = bill.getByRole('spinbutton', { name: 'Agents at once', exact: true });
    const hours = bill.getByRole('spinbutton', { name: 'Hours each' });
    check(await quantity.inputValue() === '200' && await hours.inputValue() === '24', 'A day for 200 agents', item);
    check(await bill.locator('img[src*="/images/providers/price/"]').count() >= 5, 'Every price row has a provider mark', item);
    const amount = () => bill.locator('.till-total strong').innerText();
    const day = await amount();
    const month = page.locator('#month-bill');
    const monthly = await month.locator('.job-subtotal b').innerText();
    const rivals = () => bill.locator('.till-rivals summary').allInnerTexts();
    const full = await rivals();
    check(full.some(line => line.includes('EC2 On-Demand')), 'The receipt includes the matching EC2 machine', item);
    await bill.getByRole('radio', { name: '30 days' }).click();
    check(await bill.getByRole('spinbutton', { name: 'Hours per day' }).inputValue() === '24' &&
      await amount() === monthly && (await rivals()).every((line, i) => line !== full[i]),
      'A month matches the plan receipt and reprices every cloud', item);
    await bill.getByRole('radio', { name: '1 day' }).click();
    const provider = bill.locator('.till-rivals details').first();
    await provider.locator('summary').click();
    check(await provider.locator('a[href^="/compare/"]').isVisible() &&
      (await provider.locator('.till-basis').innerText()).includes('4,800 hours'),
      'Open a provider to see the hourly calculation and comparison', item);
    await provider.locator('summary').click();
    await quantity.fill('17');
    await hours.fill('3');
    const changed = await amount();
    check(monthly !== await month.locator('.job-subtotal b').innerText() &&
      (await month.innerText()).includes('17 agents × 3 hours a day'),
      'The monthly estimate uses the same workload', item);
    check(day !== changed && (await bill.locator('h1').innerText()).includes(changed) &&
      (await rivals()).every((line, i) => line !== full[i]), 'Changing the workload reprices the same job on every cloud', item);
    if (engine === chromium) {
      await bill.getByRole('button', { name: 'Copy bill link' }).click();
      await bill.getByText('Link copied').waitFor();
      const url = await page.evaluate(() => navigator.clipboard.readText());
      check(url === base + '/?agents=17&hours=3', 'The estimate link includes only the workload', item);
    }
    await quantity.fill('200');
    await hours.fill('24');
    check(day === await amount(), 'The receipt can be restored', item);

    const agents = page.locator('#agents');
    const panel = page.locator('#terminal');
    const clip = panel.locator('.mk-term[data-state="controlled"]');
    const editors = page.locator('#program .sc-standalone');
    const names = await agents.locator('.sr-card-h strong').allInnerTexts();
    check(names.join(',') === 'Claude Code,Codex,Prime Agent,OpenCode,Pi,Hermes', 'All recorded agents are in the picker', item);
    check(await page.locator('.ce-result,.qs-editor,#fleet-code,.app-tabs').count() === 0, 'No embedded example editor on home', item);
    await agents.scrollIntoViewIfNeeded();
    await agents.locator('.job-fan .sr-wire').first().waitFor({ state: 'attached' });
    const cables = page.locator('svg.cables');
    check(await cables.count() >= 4 && await cables.evaluateAll(nodes => nodes.every(svg =>
      svg.querySelectorAll('[data-strand] .sr-wire-pulse').length >= 3 && [...svg.querySelectorAll('.sr-wire-pulse')].every(p =>
        p.getTotalLength() > 0 && getComputedStyle(p).animationName === 'none'))),
      'Cable lights rest with reduced motion', item);
    await panel.scrollIntoViewIfNeeded();
    await clip.waitFor();
    await clip.locator('.xterm-rows').waitFor();
    const prompt = await agents.locator('.job-ticket p').innerText();
    const stacked = await agents.locator('.sr-card').evaluateAll(cards => cards[0].offsetTop !== cards[2].offsetTop);
    const replayTasks = await panel.locator('.sr-stage-prompt').allTextContents();
    check(stacked ? replayTasks[0]?.includes(prompt) : !replayTasks.length, 'The replay carries the task when cards stack', item);
    const screen = clip.locator('.mk-term-screen');
    check(await screen.evaluate(el => el.clientHeight <= el.getRootNode().host.clientHeight),
      'A wrapped terminal scrolls inside its visible stage', item);
    const rested = await clip.getAttribute('data-position-ms');
    await page.waitForTimeout(300);
    check(Number(rested) > 0 && await clip.getAttribute('data-position-ms') === rested,
      'Reduced motion leaves the clip still', item);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    // A discrete jump by exactly one pitch can leave the light in place even while
    // the CSS animation is running. Look for intermediate positions on the path.
    const travelling = async pulses => {
      const positions = pulses.map(() => new Set());
      for (let frame = 0; frame < 12; frame++) {
        await new Promise(resolve => requestAnimationFrame(resolve));
        pulses.forEach((pulse, i) => {
          const style = getComputedStyle(pulse);
          if (style.stroke !== 'none') positions[i].add(style.strokeDashoffset);
        });
        if (positions.length && positions.every(p => p.size >= 3)) return true;
      }
      return false;
    };

    await cables.first().scrollIntoViewIfNeeded();
    await page.locator('.till-tail[data-run]').waitFor();
    check(await cables.first().locator('.sr-wire-pulse').evaluateAll(travelling), 'The lights travel along the hero wires', item);
    await agents.scrollIntoViewIfNeeded();
    check(await agents.locator('.job-fan .sr-wire-pulse').evaluateAll(travelling), 'Agent lights travel on the task wires', item);
    check(await editors.count() === 4, 'Separate profile, sandbox, run and watch editors', item);
    for (const [agent, id, subject] of [
      ['Pi', 'pi', 'Center a div'], ['Prime Agent', 'prime', 'microwave'], ['Hermes', 'hermes', 'last digit of pi'],
      ['Claude Code', 'claude-code', 'build me a company'], ['OpenCode', 'opencode', 'perfect toast'], ['Codex', 'codex', 'time travel'],
    ]) {
      const card = agents.locator('.sr-card').filter({ hasText: agent });
      await card.click();
      const sandbox = await card.locator('.sr-card-id').innerText();
      await panel.locator('.mk-term[aria-label^="' + agent + ' "]').waitFor();
      const setup = page.locator('#program [data-cta="agent-setup"]');
      check((await panel.textContent()).includes(sandbox) && (await agents.locator('.job-ticket').innerText()).includes(subject) &&
        (await editors.first().innerText()).includes('harness: "' + id + '"') &&
        await setup.getAttribute('href') === 'https://sandbox.tangle.tools/dashboard/new?harness=' + id,
        agent + ' has its own prompt, sandbox, program and launch link', item);
    }
    for (const [i, line] of ['const profile', 'new Sandbox()', 'initialPrompt:', 'Watch it live:'].entries()) {
      const sheet = editors.nth(i);
      check((await sheet.locator('[data-lit]').textContent()).includes(line), 'The editor opens at ' + line, item);
      await sheet.getByRole('tab', { name: 'Python' }).click();
      check((await sheet.innerText()).includes('box.session().interactive()') && (await sheet.innerText()).includes('tui.session_id'),
        'Each Python view includes the interactive session and watch link', item);
      await sheet.getByRole('tab', { name: 'TypeScript' }).click();
    }
    if (engine === chromium) {
      await page.getByRole('button', { name: 'Copy replay link' }).click();
      await page.getByText('Link copied', { exact: true }).waitFor();
      const replay = new URL(await page.evaluate(() => navigator.clipboard.readText()));
      check(replay.origin === base && replay.searchParams.get('agent') === 'codex' && replay.hash === '#terminal',
        'The replay link does not expose a private sandbox', item);
    }
    await panel.scrollIntoViewIfNeeded();
    const playing = await clip.getAttribute('data-position-ms');
    await page.waitForFunction(([el, before]) => el.dataset.positionMs !== before,
      [await clip.elementHandle(), playing], { timeout: 5000 });
    const other = panel.locator('.job-others a');
    check(await other.count() >= 6 && await other.locator('img').count() === await other.count(), 'Other agents have setup links and logos', item);
    const race = page.locator('#parser');
    for (const name of ['OpenCode', 'Claude Code']) {
      await race.getByRole('radio', { name }).click();
      await race.locator('.mk-term[aria-label^="' + name + ' "] .xterm-rows').waitFor();
    }
    check((await race.innerText()).includes('bench/parse.js'), 'Both terminals work on the file in the Sandbox diff', item);
    const build = page.locator('.receipt');
    await page.locator('#site-versions').scrollIntoViewIfNeeded();
    const program = build.locator('#site-versions .sc-standalone');
    for (const [name, loop, count, suffix] of [
      ['TypeScript', 'Promise.all', '[1, 2, 3, 4]', 'mts'], ['Python', 'asyncio.gather', 'range(1, 5)', 'py'],
    ]) {
      await program.getByRole('tab', { name }).click();
      const visible = await program.locator('[data-lit]').evaluate(async line => {
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const pane = line.closest('[role="tabpanel"]').getBoundingClientRect();
        const rect = line.getBoundingClientRect();
        return rect.top >= pane.top && rect.bottom <= pane.bottom;
      });
      check(visible && (await program.locator('[data-lit]').textContent()).includes(loop) &&
        (await program.locator('.sc-code').textContent()).includes(count),
        name + ' opens at the loop that starts four sandboxes', item);
      if (engine === chromium) {
        await program.getByRole('button', { name: 'Copy the ' + name + ' program' }).click();
        await program.getByText('Copied', { exact: true }).waitFor();
        const source = await fs.readFile(join(ROOT, 'scripts/examples-typecheck/agents/site-versions.' + suffix), 'utf8');
        check(await page.evaluate(() => navigator.clipboard.readText()) === source, name + ' copies the entire recorded program', item);
      }
    }
    const batch = page.locator('#site-versions');
    const versions = JSON.parse(await fs.readFile(join(ROOT, 'src/data/midnight-broth.json'), 'utf8'));
    for (const [i, run] of versions.runs.entries()) {
      const row = batch.locator('.batch-list button').nth(i);
      await row.click();
      check((await row.innerText()).includes(run.sandboxId) && await row.getAttribute('aria-pressed') === 'true' &&
        await batch.locator('.batch-window img').getAttribute('alt') === 'Midnight Broth · Design ' + (i + 1),
        'Open the result for sandbox ' + run.sandboxId, item);
    }
    await batch.locator('.batch-window button').click();
    const design = page.getByRole('dialog', { name: /Midnight Broth/ });
    await design.waitFor();
    const savedPage = design.frameLocator('iframe');
    const pageLink = savedPage.locator('a[href="#menu"]').first();
    check(await pageLink.evaluate(link => link.href === 'about:srcdoc#menu'),
      'Navigation stays within the generated page', item);
    check(await savedPage.locator('#menu').evaluate(el => getComputedStyle(el).opacity === '1' &&
      !el.ownerDocument.body.innerText.includes('Checking')),
      'The menu is visible without running the generated scripts', item);
    await page.keyboard.press('Escape');
    await design.waitFor({ state: 'hidden' });
    await page.waitForFunction(() => document.activeElement?.matches('.batch-window button'), null, { timeout: 3000 });
    const bench = page.locator('#benchmark');
    // The painted hill fills a phone viewport before the chart's island is in view.
    const chart = bench.getByRole('figure');
    await chart.scrollIntoViewIfNeeded();
    await chart.locator('svg').first().waitFor();
    check((await bench.innerText()).includes('score') && (await bench.innerText()).includes('Round'),
      'The hill climb labels its score and round', item);
    await bench.getByRole('radio', { name: 'Wiring' }).click();
    const gap = bench.getByRole('button', { name: /No first or last score/ });
    await gap.click();
    check(await gap.getAttribute('aria-pressed') === 'true' &&
      (await chart.locator('ol b').allTextContents()).includes('—') && !await chart.locator('polyline').count(),
      'Missing rounds stay empty and do not create an invented trend', item);
    check((await page.locator('#sandbox').innerText()).includes('bench/parse.js'), 'Review the parser patch inside Sandbox', item);
    // The checks after this one were written with reduced motion on.
    await page.emulateMedia({ reducedMotion: 'reduce' });

    // The prompt dialog is a client:load island; before it hydrates, the closer link is a plain link to /agent/.
    const sheet = page.locator('#quick-start');
    await page.waitForFunction(() => !document.querySelector('[data-quick-start-root] astro-island')?.hasAttribute('ssr'));
    await page.locator('#start [data-open-start]').click();
    await sheet.waitFor();
    check(await sheet.locator('pre').innerText().then(text => text.includes('saved note')), 'Start with a sandbox the user can resume', item);
    check(await sheet.getByRole('radio').count() === 5 && await sheet.locator('select, a:not([data-cta])').count() === 0,
      'Five prompt rows and no dropdown or text links', item);
    check(await sheet.locator('label', { hasText: 'Draft release notes' }).locator('img').count() === 2, 'A project row shows the logos of its apps', item);
    await sheet.getByRole('radio', { name: /Try a model with Router/ }).click();
    check((await sheet.locator('pre').innerText()).includes('Tangle Router'), 'A model request can replace the sandbox prompt', item);
    await sheet.getByRole('button', { name: 'Close', exact: true }).click();
    await sheet.waitFor({ state: 'hidden' });
    if (name === 'desktop' || name === 'phone') {
      await page.locator('#start [data-open-start]').click();
      await sheet.getByRole('radio', { name: /Turn design feedback into tickets/ }).click();
      const brief = await sheet.locator('pre').innerText();
      check(brief.includes('Figma') && brief.includes('Linear') && !brief.includes('Tangle Router'), 'The project opens its own prompt', item);
      if (engine === chromium) {
        await sheet.locator('[data-start-now-copy]').click();
        await page.waitForFunction(() => document.querySelector('#quick-start [data-start-now-copy] span').textContent === 'Copied');
        const copy = await page.evaluate(() => navigator.clipboard.readText());
        check(copy.includes('Figma') && copy.includes('Linear') && copy.includes('agent-setup.md?utm_source=assistant&utm_medium=home'), 'The copied project includes the setup link', item);
      }
      await page.keyboard.press('Escape');
      await sheet.waitFor({ state: 'hidden' });

      const hub = page.locator('#integrations');
      for (const [id, apps] of [['release-notes-to-x', 'github,twitter'], ['open-prs-slack-digest', 'github,slack']]) {
        const template = hub.locator(`[data-template="${id}"]`);
        await template.click();
        const lit = await hub.locator('[data-provider][data-lit]').evaluateAll(nodes => nodes.map(n => n.dataset.provider).sort());
        check(await template.getAttribute('aria-pressed') === 'true' && lit.join(',') === apps, 'Highlight only the apps for ' + id, item);
        check(await hub.locator('[data-panel]:visible').getAttribute('data-panel') === id &&
          await hub.locator('[data-panel]:visible li').count() === 3, 'Show the selected workflow steps for ' + id, item);
        check(await hub.locator('#tpl-go').getAttribute('href') === 'https://id.tangle.tools/app/workflows/new?template=' + id,
          'Open the selected template in the editor for ' + id, item);
      }

      // The highlighted workflow is an example. Only manual choices go to Hub.
      const pin = id => hub.locator('[data-provider="' + id + '"]');
      const hubSetup = hub.locator('#hub-chosen .setup');
      const selected = async () => new URL(await hubSetup.getAttribute('href')).searchParams.get('connect');
      await pin('figma').click();
      check(await selected() === 'figma' && await hub.locator('#tpl-go').isHidden(), 'Start with one chosen app', item);
      await pin('slack').click();
      const wires = hub.locator('[data-ray].on');
      check((await wires.evaluateAll(nodes => nodes.map(n => n.dataset.ray).sort())).join(',') === 'figma,slack' &&
        await wires.locator('.sr-wire-pulse:visible').count() === 4 && await wires.locator('[data-return]').count() === 2 &&
        await wires.locator('.sr-wire-pulse').evaluateAll(nodes => nodes.every(n => getComputedStyle(n).animationName === 'none')),
        'Only selected apps have outgoing and returning pulses', item);
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await hub.locator('.sky[data-run]').waitFor();
      check(await wires.locator('.sr-wire-pulse').evaluateAll(travelling),
        'Both lights travel when motion is enabled on the selected apps', item);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      check(await hubSetup.getAttribute('href') === 'https://id.tangle.tools/app/integrations?connect=figma%2Cslack',
        'Set up just the two chosen apps in order', item);
      await pin('figma').click();
      check(await selected() === 'slack' && await pin('figma').getAttribute('aria-pressed') === 'false' &&
        await wires.count() === 1 && await wires.getAttribute('data-ray') === 'slack', 'Toggle a logo and its wire off', item);
      await hub.locator('#browse-hub').click();
      await hub.locator('#hub-search').fill('GitHub');
      await hub.locator('#hub-list input[value="github"]').check();
      await hub.locator('#hub-filter').click();
      const chosenApps = hub.locator('#hub-list label:visible');
      check(await chosenApps.count() === 2, 'Selected shows only the chosen apps', item);
      // Browsers can return colors as rgb() or color(srgb ...). Sample both as sRGB.
      const contrast = await chosenApps.first().evaluate(row => {
        const ctx = document.createElement('canvas').getContext('2d');
        const luminance = color => {
          ctx.fillStyle = color;
          ctx.fillRect(0, 0, 1, 1);
          const rgb = ctx.getImageData(0, 0, 1, 1).data;
          return [0.2126, 0.7152, 0.0722].reduce((sum, weight, i) => {
            const c = rgb[i] / 255;
            return sum + weight * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
          }, 0);
        };
        const style = getComputedStyle(row);
        const a = luminance(style.color), b = luminance(style.backgroundColor);
        return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      });
      check(contrast >= 4.5, 'Selected app names remain legible', item);
      const dialogLink = hub.locator('#hub-picker .setup');
      check(await dialogLink.getAttribute('href') === await hubSetup.getAttribute('href') && await selected() === 'slack,github',
        'Search adds to the same selection', item);
      await page.keyboard.press('Escape');
      await hub.locator('#hub-clear').click();
      check(await hubSetup.isHidden() && await hubSetup.getAttribute('href') === null &&
        await hub.locator('[data-panel]:visible').getAttribute('data-panel') === 'open-prs-slack-digest',
        'Clearing removes the setup link and restores the last preview', item);

      // Follow the links a reader uses, then edit the estimate once the island hydrates.
      await page.locator('#pricing [data-cta="plans-pricing"]').click();
      await page.waitForURL(url => url.origin === base && url.pathname === '/pricing/');
      await page.locator('[data-cta="pricing-estimate"]').click();
      await page.waitForFunction(() => !document.querySelector('#estimate astro-island')?.hasAttribute('ssr'));
      const estimate = page.locator('#estimate .est');
      const sandboxCount = estimate.getByRole('spinbutton', { name: 'Sandboxes at once' });
      const dailyHours = estimate.getByRole('spinbutton', { name: 'Hours per day' });
      const total = estimate.locator('.est-total b');
      const monthlyPrice = async () => Number((await total.innerText()).replace(/[$,]/g, ''));
      const sliders = estimate.getByRole('slider');
      const ec2 = estimate.locator('[data-provider="EC2 On-Demand"]');
      check(await sandboxCount.inputValue() === '200' && await dailyHours.inputValue() === '24' &&
        (await estimate.locator('.est-time').innerText()).includes('144,000 sandbox hours') &&
        (await estimate.locator('.est-extras').innerText()).includes('Billed separately') &&
        (await ec2.innerText()).includes('c7a.large'), 'The initial receipt prices 200 sandboxes all day and excludes inference', item);
      await estimate.locator('#compare').evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await page.locator('#estimate').evaluate(el => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
      check(await sandboxCount.evaluate(input => {
        const r = input.getBoundingClientRect();
        return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === input;
      }), 'The sandbox count is reachable after returning from the provider comparison', item);
      await sliders.first().press('Home');
      await dailyHours.fill('1');
      check(await sandboxCount.inputValue() === '1' && await sliders.last().getAttribute('aria-valuenow') === '1',
        'Input and slider agree on one sandbox for one hour a day', item);
      const rate = Number((await estimate.locator('.est-rate b').innerText()).slice(1));
      check(rate > 0 && Math.abs(await monthlyPrice() - 30 * rate) < 0.01,
        'One hour a day costs 30 hours at the displayed rate', item);
      check(await estimate.getByRole('spinbutton').count() === 6 && await estimate.getByLabel(/usage cap/i).count() === 0,
        'Estimate compute and storage without a spending cap', item);
      const frame = () => estimate.evaluate(node => Array.from(node.querySelectorAll(
        '.est-stage,.est-bill,.est-providers,.est-providers th,.est-charges th'
      ), el => {
        const { x, y, width, height } = el.getBoundingClientRect();
        return [x, Math.round(y + scrollY), width, height];
      }));
      const dimensions = JSON.stringify(await frame());
      await dailyHours.fill('');
      check(await total.innerText() === '—' && await dailyHours.getAttribute('aria-invalid') === 'true',
        'Editing an empty field hides the previous quote', item);
      await sandboxCount.fill('77');
      await dailyHours.fill('4.5');
      check(await monthlyPrice() > 200 && await sliders.first().getAttribute('aria-valuenow') === '77' &&
        JSON.stringify(await frame()) === dimensions,
        'An exact count and a partial day show the full month without moving the columns', item);
      const disk = estimate.getByRole('spinbutton', { name: /Sandbox disk/ });
      await estimate.getByRole('button', { name: /Around the clock/ }).click();
      await disk.fill('100');
      check((await estimate.locator('.est-advice').innerText()).includes('EC2 costs') &&
        JSON.stringify(await frame()) === dimensions, 'Larger disks can make EC2 cheaper without moving the comparison', item);
      await estimate.getByRole('spinbutton', { name: /Volume/ }).fill('80');
      check((await estimate.locator('.est-bill').innerText()).includes('80 GB'), 'Volume storage is a separate charge', item);
      await sandboxCount.fill('101');
      check((await estimate.locator('.est-merchant').innerText()).includes('Pro') &&
        (await estimate.locator('dl').innerText()).includes('Usage credit'), 'The paid plan includes a usage credit', item);
      await sliders.first().press('End');
      await sliders.last().press('End');
      const shared = await monthlyPrice();
      check(await sandboxCount.inputValue() === '10000' && await dailyHours.inputValue() === '24' && shared > 100000,
        'Both sliders reach the full month at maximum load', item);
      await estimate.getByRole('radio', { name: 'Dedicated' }).click();
      const dedicated = await monthlyPrice();
      check(dedicated > shared && (await estimate.locator('.est-charges').innerText()).includes('dedicated') &&
        (await ec2.innerText()).includes('c7a.large'), 'Dedicated cores change the bill at the same size', item);
      await estimate.getByRole('combobox', { name: /Size/ }).click();
      await page.getByRole('option', { name: /Large/ }).click();
      const amountsFit = await estimate.locator('.est-total b, .tangle-data-table-scroll, td[data-align="end"]')
        .evaluateAll(cells => cells.every(el => el.scrollWidth <= el.clientWidth + 1));
      check(await monthlyPrice() > dedicated && (await ec2.innerText()).includes('c7a.2xlarge') && amountsFit,
        'The largest bill and provider amounts fit without horizontal scrolling', item);
      await page.locator('#cap').scrollIntoViewIfNeeded();
      await page.locator('#cap .tg-cb').waitFor();

      await page.goto(base + '/?example=sandboxes/branch-into-two#quickstart-title', { waitUntil: 'commit' });
      await selectedFile('branch-into-two').waitFor();
      // A bookmark opens idle under reduced motion. Play reveals the complete recording.
      await editor.locator('.qs-main[data-state="idle"]').waitFor();
      await editor.getByRole('button', { name: 'Play the recorded run', exact: true }).click();
      await editor.locator('.qs-main[data-state="ended"]').waitFor();
      check(new URL(page.url()).pathname === '/examples/' && (await editor.locator('.qs-code').textContent()).includes('parent.branch(2)') &&
        await output.locator('[data-timeline-step]').count() > 0, 'The branching bookmark opens the source and its recorded run', item);
    }
    if (name === 'desktop') {
      await page.goto(base + '/?example=sandboxes/ralph-loop&utm_source=qa-example#quickstart-title', { waitUntil: 'commit' });
      await selectedFile('ralph-loop').waitFor();
      check(new URL(page.url()).searchParams.get('utm_source') === 'qa-example', 'Bookmarked examples keep their source', item);
    }
    const knownTelemetry = request => {
      const { origin, pathname } = new URL(request.url);
      return (origin === 'https://id.tangle.tools' && pathname === '/journey.js') ||
        (origin === 'https://www.googletagmanager.com' && pathname === '/gtag/js') ||
        (origin === 'https://static.cloudflareinsights.com' && /^\/beacon\.min\.js(?:\/|$)/.test(pathname));
    };
    // WebKit reports a refused telemetry script as a page error with no URL, some time after the request fails.
    // On a loaded gate host that gap passed a fixed 1 s window (1220 and 1369 ms in two runs), so each denial is
    // paired with its own earlier telemetry failure instead, and only when no other script failed around it.
    const denial = 'Cross-origin script load denied by Cross-Origin Resource Sharing policy.';
    const failedScripts = requestFailures.filter(request => request.method === 'GET' && request.type === 'script');
    const unpaired = failedScripts.filter(knownTelemetry).map(request => request.at);
    const telemetryDenials = new Set();
    for (const error of [...item.errorDetails].sort((a, b) => a.at - b.at)) {
      if (error.message !== denial) continue;
      const near = failedScripts.filter(request => request.at <= error.at + 1000 && error.at - request.at < 10000);
      const pair = unpaired.findIndex(at => at <= error.at + 1000 && error.at - at < 10000);
      if (near.every(knownTelemetry) && pair >= 0) { unpaired.splice(pair, 1); telemetryDenials.add(error); }
    }
    item.optionalTelemetryErrors = item.errorDetails.filter(error => telemetryDenials.has(error));
    item.appErrors = item.errorDetails.filter(error => !telemetryDenials.has(error));
    check(item.appErrors.length === 0, 'Browser application errors', item);
  } catch (error) { report.failures.push({ case: name, message: String(error) }); }
  await page.close(); await context.close(); await browser.close();
}
await fs.writeFile(`${out}/results.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify({ base, revision: process.env.TANGLE_BUILD_REVISION ?? null, cases: report.cases.length, failures: report.failures, evidence: out, quality: report.quality }));
if (report.failures.length) process.exitCode = 1;
