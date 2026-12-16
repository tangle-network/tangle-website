// Proof-only walkthrough (never merged): a new visitor on the live site goes from the home page to the sign-up form,
// on desktop and phone. Every POST is recorded then aborted, so it creates no account and sends no analytics.
import { createRequire } from 'node:module';
const { chromium } = createRequire(new URL('./examples-typecheck/package.json', import.meta.url))('playwright');

const HOME = process.argv[2] ?? 'https://tangle.tools/';
const UA = {
  desktop: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  phone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
};
const log = (kind, data) => console.log(`WALK ${JSON.stringify({ kind, ...data })}`);
const shot = async (page, name, fullPage = false) => {
  const b64 = (await page.screenshot({ type: 'jpeg', quality: 50, fullPage, scale: 'css', timeout: 20000 })).toString('base64');
  for (let i = 0; i < b64.length; i += 3000) console.log(`SHOT ${name} ${i / 3000} ${b64.slice(i, i + 3000)}`);
  console.log(`SHOTEND ${name}`);
};

async function walk(name, viewport, mobile) {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport, userAgent: UA[name], locale: 'en-US',
    ...(mobile ? { isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : {}) });
  const t0 = Date.now(), at = () => Date.now() - t0;
  const posts = [], navs = [], failed = [], errors = [];
  await context.route('**/*', async route => {
    const r = route.request();
    if (['GET', 'HEAD', 'OPTIONS'].includes(r.method())) return route.continue();
    const url = new URL(r.url());
    let body = r.postData() ?? '';
    let summary;
    try {
      const json = JSON.parse(body);
      summary = url.pathname === '/v1/events'
        ? { surface: json.surface, automated: json.automated, events: (json.events ?? []).map(e => ({ name: e.name, path: e.path, target: e.target, props: e.props })) }
        : { keys: Object.keys(json) };
    } catch { summary = { bytes: body.length, en: url.searchParams.get('en'), ep: [...url.searchParams].filter(([k]) => k.startsWith('ep.')) }; }
    posts.push({ at: at(), method: r.method(), host: url.host, path: url.pathname, summary });
    return route.abort();
  });
  const page = await context.newPage();
  page.on('framenavigated', f => { if (f === page.mainFrame()) navs.push({ at: at(), url: f.url().slice(0, 160) }); });
  page.on('requestfailed', r => { if (!['GET', 'HEAD', 'OPTIONS'].includes(r.method())) return; failed.push({ url: r.url().slice(0, 120), error: r.failure()?.errorText }); });
  page.on('pageerror', e => errors.push(String(e).slice(0, 200)));
  page.on('console', m => { if (m.type() === 'error') errors.push(('console: ' + m.text()).slice(0, 200)); });

  const steps = [];
  const step = (label, extra = {}) => { const s = { label, at: at(), url: page.url().slice(0, 140), ...extra }; steps.push(s); log('step', { device: name, ...s }); };
  try {
    await page.goto(HOME, { waitUntil: 'domcontentloaded', timeout: 60000 });
    step('home DOMContentLoaded');
    await page.waitForLoadState('load', { timeout: 60000 }).catch(() => {});
    step('home load');
    const fold = await page.evaluate(() => {
      const vis = el => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
      const box = el => { const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y + scrollY), w: Math.round(r.width), h: Math.round(r.height) }; };
      const links = [...document.querySelectorAll('a')].filter(a => /create account/i.test(a.textContent ?? ''));
      const hero = document.querySelector('a[data-cta="hero-start"]');
      const hr = hero?.getBoundingClientRect();
      const top = hero && vis(hero) ? document.elementFromPoint(hr.x + hr.width / 2, hr.y + hr.height / 2) : null;
      const nav = performance.getEntriesByType('navigation')[0];
      const res = performance.getEntriesByType('resource');
      const fixed = [...document.querySelectorAll('body *')].filter(el => { const s = getComputedStyle(el); return (s.position === 'fixed' || s.position === 'sticky') && vis(el); })
        .map(el => ({ tag: el.tagName.toLowerCase(), cls: String(el.className).slice(0, 60), ...box(el) })).slice(0, 8);
      return {
        viewport: { w: innerWidth, h: innerHeight }, docHeight: document.documentElement.scrollHeight,
        overflowX: document.documentElement.scrollWidth - innerWidth,
        h1: document.querySelector('h1')?.textContent?.replace(/\s+/g, ' ').trim(),
        lead: document.querySelector('.hero .lead')?.textContent?.trim(),
        createAccountLinks: links.map(a => ({ cta: a.dataset.cta, visible: vis(a), inFirstViewport: vis(a) && a.getBoundingClientRect().top < innerHeight && a.getBoundingClientRect().bottom > 0, ...box(a), href: a.getAttribute('href') })),
        heroCta: hero ? { visible: vis(hero), ...box(hero), aboveFold: vis(hero) && hr.bottom <= innerHeight, coveredBy: top && top !== hero && !hero.contains(top) ? top.tagName.toLowerCase() + '.' + String(top.className).slice(0, 40) : null } : null,
        heroButtons: [...document.querySelectorAll('.hero a, .hero button')].map(a => ({ text: a.textContent?.replace(/\s+/g, ' ').trim(), cta: a.dataset.cta, visible: vis(a) })),
        fixed,
        timing: nav ? { ttfb: Math.round(nav.responseStart), dcl: Math.round(nav.domContentLoadedEventEnd), load: Math.round(nav.loadEventEnd), transferKB: Math.round((nav.transferSize + res.reduce((n, r) => n + (r.transferSize || 0), 0)) / 1024), requests: res.length + 1 } : null,
        thirdParty: [...new Set(res.map(r => new URL(r.name).host))].filter(h => !h.endsWith('tangle.tools')),
      };
    });
    log('home', { device: name, ...fold });
    await shot(page, `${name}-1-home`);
    await page.waitForTimeout(1500);
    // The visitor taps the hero's Create account.
    const hero = page.locator('a[data-cta="hero-start"]');
    await hero.scrollIntoViewIfNeeded();
    step('tap hero Create account');
    await hero.click({ timeout: 15000 });
    await page.waitForURL(/id\.tangle\.tools\/login/, { timeout: 60000 });
    step('id.tangle.tools/login URL');
    const field = page.locator('input[type=email], input[name=email], input[autocomplete=email], input[autocomplete=username]').first();
    await field.waitFor({ state: 'visible', timeout: 60000 }).catch(() => {});
    step('sign-up form visible', { emailField: await field.isVisible().catch(() => false) });
    await page.waitForTimeout(2500);
    const form = await page.evaluate(() => {
      const vis = el => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
      const txt = el => (el.innerText ?? el.textContent ?? '').replace(/\s+/g, ' ').trim();
      const email = document.querySelector('input[type=email], input[name=email], input[autocomplete=email], input[autocomplete=username]');
      return {
        title: document.title, headings: [...document.querySelectorAll('h1,h2,h3')].filter(vis).map(txt),
        inputs: [...document.querySelectorAll('input,select,textarea')].filter(vis).map(i => ({ type: i.type, name: i.name, placeholder: i.placeholder, autocomplete: i.autocomplete, required: i.required, label: i.labels?.[0] ? txt(i.labels[0]) : i.getAttribute('aria-label') })),
        buttons: [...document.querySelectorAll('button, [role=button], input[type=submit]')].filter(vis).map(b => ({ text: txt(b) || b.getAttribute('aria-label'), type: b.type, disabled: b.disabled })),
        links: [...document.querySelectorAll('a')].filter(vis).map(a => ({ text: txt(a).slice(0, 60), href: (a.getAttribute('href') ?? '').slice(0, 100) })),
        emailInForm: !!email?.closest('form'), forms: document.querySelectorAll('form').length,
        iframes: [...document.querySelectorAll('iframe')].map(f => (f.src || '').slice(0, 80)),
        checkboxes: [...document.querySelectorAll('input[type=checkbox]')].filter(vis).map(c => ({ checked: c.checked, label: c.labels?.[0] ? txt(c.labels[0]).slice(0, 120) : null })),
        bodyText: txt(document.body).slice(0, 1500),
        viewport: { w: innerWidth, h: innerHeight }, docHeight: document.documentElement.scrollHeight,
        overflowX: document.documentElement.scrollWidth - innerWidth,
      };
    });
    log('form', { device: name, ...form });
    await shot(page, `${name}-2-signup`, true);
    // Fill and press the primary submit; the route above aborts the POST, so no account is made.
    if (await field.isVisible().catch(() => false)) {
      await field.fill('walkthrough-no-account@example.com');
      const pw = page.locator('input[type=password]');
      for (let i = 0; i < await pw.count(); i += 1) if (await pw.nth(i).isVisible()) await pw.nth(i).fill('Walkthrough-not-a-real-1!');
      const name_ = page.locator('input[name=name], input[autocomplete=name]').first();
      if (await name_.isVisible().catch(() => false)) await name_.fill('Walk Through');
      await shot(page, `${name}-3-filled`, true);
      const submit = page.locator('form button[type=submit], button[type=submit]').first();
      const submitText = await submit.innerText().catch(() => null);
      step('press submit', { submitText, disabled: await submit.isDisabled().catch(() => null) });
      await submit.click({ timeout: 10000 }).catch(e => step('submit click failed', { error: String(e).slice(0, 200) }));
      await page.waitForTimeout(4000);
      step('after submit (POST aborted)', { visibleText: (await page.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 600) });
      await shot(page, `${name}-4-after-submit`, true);
    }
    // A second tap target: the header's Create account, as a returning visitor would see it.
  } catch (e) {
    step('error', { error: String(e).slice(0, 400) });
    await shot(page, `${name}-error`).catch(() => {});
  }
  log('summary', { device: name, totalMs: at(), navs, posts, failedPosts: failed, errors: errors.slice(0, 20) });
  await browser.close();
}

await walk('desktop', { width: 1440, height: 900 }, false);
await walk('phone', { width: 390, height: 844 }, true);
