// The website's plan catalog must match the identity service. Validate the shared sandbox estimate and /pricing's columns,
// including each feature's wording, its plan and the limits the services enforce.
// It also fails when a built compare page, guide, llms.txt or llms-full.txt states a first top-up other than the one
// the Sandbox rate card serves.
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  PLANS, PLANS_URL, RATE_CARD_URL, comparisonRows, fetchFirstTopupMinUsd,
  formatUsdCents, planPrice, sandboxesAtOnce, shownFeatures,
} from '../src/data/plans.mjs';
import { LIMITS_URL, SHARED_LIMIT_ROWS, fetchPlanLimits } from '../src/data/plan-limits.mjs';

export function comparePlans(served) {
  const problems = [];
  const list = served && Array.isArray(served.data) ? served.data : null;
  if (!list) return ['the served body has no data array'];
  for (const plan of PLANS) {
    const live = list.find((item) => item.id === plan.id);
    if (!live) { problems.push(`${plan.id}: the website states this plan and the catalog does not serve it`); continue; }
    for (const key of ['name', 'monthlyPriceCents', 'creditsPerMonth']) {
      if (live[key] !== plan[key]) problems.push(`${plan.id}.${key}: the catalog serves ${JSON.stringify(live[key])}, the website states ${JSON.stringify(plan[key])}`);
    }
    if (JSON.stringify(live.features) !== JSON.stringify(plan.features)) problems.push(`${plan.id}.features: the catalog serves ${JSON.stringify(live.features)}, the website states ${JSON.stringify(plan.features)}`);
    if (live.limits?.concurrent !== (sandboxesAtOnce(plan.features[0]) ?? -1)) {
      problems.push(`${plan.id}.limits.concurrent: the numeric catalog limit disagrees with "${plan.features[0]}"`);
    }
    if (Boolean(live.isPopular) !== plan.popular) problems.push(`${plan.id}.isPopular: the catalog serves ${Boolean(live.isPopular)}, the website states ${plan.popular}`);
  }
  for (const live of list) {
    if (!PLANS.some((plan) => plan.id === live.id)) problems.push(`${live.id}: the catalog serves this plan and the website does not state it`);
  }
  return problems;
}

const decode = (value) => value.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const visibleText = (html) => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

/** Every element carrying data-plan-feature, as { feature, text } with the element's visible text. */
export function featureCells(html) {
  const cells = [];
  const open = /<(\w+)\b[^>]*\sdata-plan-feature="([^"]*)"[^>]*>/g;
  for (let match; (match = open.exec(html));) {
    const tag = match[1];
    const nested = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'g');
    nested.lastIndex = open.lastIndex;
    let depth = 1, end = html.length;
    for (let m; depth > 0 && (m = nested.exec(html));) {
      depth += m[1] ? -1 : 1;
      if (depth === 0) end = m.index;
    }
    cells.push({ feature: decode(match[2]), text: visibleText(html.slice(open.lastIndex, end)) });
  }
  return cells;
}

/** The plan and the row both matter. A real price in the wrong column is still wrong. */
export function comparisonProblems(html) {
  const problems = [];
  const table = html.match(/<table\b[^>]*\sdata-plan-table\b[^>]*>([\s\S]*?)<\/table>/)?.[1];
  if (!table) return ['missing plan comparison table'];
  const headings = [...table.matchAll(/<th\b[^>]*\sdata-plan="([^"]+)"[^>]*>([\s\S]*?)<\/th>/g)];
  if (headings.length !== PLANS.length || PLANS.some((plan, index) =>
    headings[index]?.[1] !== plan.id || visibleText(headings[index][2]) !== plan.name)) {
    problems.push('the comparison columns must name each plan in catalog order');
  }
  const rows = [...table.matchAll(/<tr\b[^>]*\sdata-plan-row="([^"]+)"[^>]*>([\s\S]*?)<\/tr>/g)];
  const expectedRows = comparisonRows();
  if (rows.length !== expectedRows.length) problems.push('unexpected number of comparison rows');
  for (const { id, label, cells } of expectedRows) {
    const found = rows.filter((match) => match[1] === id);
    if (found.length !== 1) {
      problems.push(`expected one "${label}" row, found ${found.length}`);
      continue;
    }
    const row = found[0][2];
    const values = [...row.matchAll(/<td\b([^>]*)>([\s\S]*?)<\/td>/g)];
    if (visibleText(row.match(/<th\b[^>]*>([\s\S]*?)<\/th>/)?.[1] ?? '') !== label || values.length !== cells.length) {
      problems.push(`"${label}" must label one value per plan`);
      continue;
    }
    cells.forEach(({ text, feature }, index) => {
      const [, attrs, content] = values[index];
      const source = /\sdata-plan-feature="([^"]*)"/.exec(attrs)?.[1];
      if (visibleText(content) !== text || (source && decode(source)) !== feature) {
        problems.push(`"${label}" on ${PLANS[index].name} must say "${text}" for this plan`);
      }
    });
  }
  const expected = expectedRows.flatMap((r) => r.cells).filter((cell) => cell.feature).length;
  if (featureCells(html).length !== expected) problems.push('the comparison has a missing or extra feature');
  if (/\bunlimited\b/i.test(visibleText(html))) problems.push('the page says "unlimited"');
  return problems;
}

/**
 * A page that draws the plans: each plan has its card and price, and each feature the site prints appears in an element
 * whose data-plan-feature is that feature word for word and whose text is the wording FEATURE_WORDING gives it (the feature
 * itself when it has none). An element naming a feature no plan states, or printing anything else, fails, and so does a
 * feature the page does not say. The word "unlimited" on the page fails.
 */
export function renderedPlanProblems(html) {
  const text = visibleText(html);
  const problems = [];
  const cells = featureCells(html);
  const expected = new Map();
  for (const plan of PLANS) {
    if (!html.includes(`data-plan="${plan.id}"`)) problems.push(`the page has no plan card for ${plan.id}`);
    if (!text.includes(planPrice(plan))) problems.push(`the page does not print ${plan.name}'s price ${planPrice(plan)}`);
    for (const { feature, text: wording } of shownFeatures(plan)) {
      const seen = expected.get(feature);
      expected.set(feature, { text: wording, count: (seen?.count ?? 0) + 1 });
      if (!text.includes(wording)) problems.push(`the page does not say: ${wording}`);
    }
  }
  if (/\bunlimited\b/i.test(text)) problems.push('the page says "unlimited"');
  for (const [feature, { text: wording, count }] of expected) {
    const found = cells.filter((cell) => cell.feature === feature).length;
    if (found !== count) problems.push(`the page has ${found} element(s) for "${feature}", the plans state it ${count} time(s)`);
  }
  for (const cell of cells) {
    const want = expected.get(cell.feature);
    if (!want) { problems.push(`an element names "${cell.feature}", which no plan states`); continue; }
    if (cell.text !== want.text) problems.push(`the element for "${cell.feature}" prints "${cell.text}", not "${want.text}"`);
  }
  return problems;
}

/** The limits printed once above the plans: exactly one element per row, printing what every plan's served limit says. */
export function renderedLimitProblems(html, limits) {
  const problems = [];
  const cells = new Map();
  for (const m of html.matchAll(/<(\w+)\b[^>]*\sdata-limit="([^"]+)"[^>]*>([\s\S]*?)<\/\1>/g)) {
    if (cells.has(m[2])) problems.push(`the plans have two cells for ${m[2]}`);
    cells.set(m[2], visibleText(m[3]));
  }
  for (const [row, label, cell] of SHARED_LIMIT_ROWS) {
    const wants = new Set(limits.map(cell));
    if (wants.size !== 1) { cells.delete(row); problems.push(`"${label}" differs between plans (${[...wants].join(', ')}); the page prints it once`); continue; }
    const [want] = wants;
    if (!cells.has(row)) problems.push(`the plans have no "${label}" cell`);
    // Case aside: a sentence prints "no limit" where the table prints "No limit".
    else if (cells.get(row).toLowerCase() !== want.toLowerCase()) problems.push(`"${label}" prints "${cells.get(row)}"; ${LIMITS_URL} says "${want}"`);
    cells.delete(row);
  }
  for (const key of cells.keys()) problems.push(`the page has a limit cell ${key} that no shared row backs`);
  return problems;
}

const TOPUP_CARRIERS = new Set(['compare.md', 'compare/index.html', 'llms.txt', 'llms-full.txt']);

/**
 * The first top-up, over built files as [path, text]: a file that states "prepaid credit, from $X" must state the amount
 * the rate card serves, and compare.md, /compare/, llms.txt, llms-full.txt and any page saying a new account "starts
 * with no credit" (the compare tables' credit row, the guides' free-credit answer) must state it.
 */
export function firstTopupProblems(files, usd) {
  const want = formatUsdCents(Math.round(usd * 100));
  const problems = [];
  for (const [path, raw] of files) {
    const text = path.endsWith('.html') ? visibleText(raw) : raw;
    const stated = [...text.matchAll(/prepaid credit, from (\$\d+(?:\.\d{2})?)/g)].map((m) => m[1]);
    for (const amount of new Set(stated)) {
      if (amount !== want) problems.push(`${path} says the first top-up is from ${amount}; ${RATE_CARD_URL} serves firstTopupMinUsd ${usd}`);
    }
    const required = TOPUP_CARRIERS.has(path) || text.includes('starts with no credit');
    if (required && !stated.includes(want)) problems.push(`${path} does not state the first top-up, "prepaid credit, from ${want}"`);
  }
  return problems;
}

/** The built files that state the first top-up, relative to dist/client. */
async function topupFiles(root = 'dist/client') {
  const paths = ['compare.md', 'llms.txt', 'llms-full.txt'];
  for (const dir of ['compare', 'guides']) {
    for (const entry of await readdir(join(root, dir), { withFileTypes: true })) {
      if (entry.isDirectory()) paths.push(`${dir}/${entry.name}/index.html`);
      else if (entry.name.endsWith('.md') || entry.name === 'index.html') paths.push(`${dir}/${entry.name}`);
    }
  }
  return Promise.all(paths.map(async (path) => [path, await readFile(join(root, path), 'utf8')]));
}

async function main() {
  let served;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await fetch(PLANS_URL, { headers: { accept: 'application/json' } });
      if (response.status !== 200) throw new Error(`${PLANS_URL} answered ${response.status}`);
      served = await response.json();
      break;
    } catch (error) {
      if (attempt === 3) throw error;
      await new Promise((resolve) => setTimeout(resolve, 2000 * attempt));
    }
  }
  const limits = await fetchPlanLimits();
  const [topup, files] = await Promise.all([fetchFirstTopupMinUsd(), topupFiles()]);
  const [home, pricing] = await Promise.all(['index.html', 'pricing/index.html']
    .map(path => readFile(join('dist/client', path), 'utf8')));
  const receipt = /<astro-island\b[^>]*component-url="([^"]*\/Estimate\.[^"]+\.js)"/;
  const pricingReceipt = pricing.match(receipt)?.[1];
  const homeSection = home.split('id="price-day"')[1]?.split('id="start"')[0] ?? '';
  const problems = [
    ...comparePlans(served),
    ...comparisonProblems(pricing).concat(renderedLimitProblems(pricing, limits)).map(p => '/pricing: ' + p),
    ...(!pricingReceipt || homeSection.match(receipt)?.[1] !== pricingReceipt
      ? ['homepage and /pricing must mount the same sandbox estimate'] : []),
    ...(!homeSection.includes('href="/pricing/"') ? ['homepage receipt must link to the plan comparison'] : []),
    ...firstTopupProblems(files, topup),
  ];
  if (problems.length) {
    console.error(`check:plans failed:\n- ${problems.join('\n- ')}`);
    process.exit(1);
  }
  const want = `prepaid credit, from ${formatUsdCents(Math.round(topup * 100))}`;
  const stating = files.filter(([path, raw]) => (path.endsWith('.html') ? visibleText(raw) : raw).includes(want)).length;
  console.log(`check:plans ok: ${PLANS.length} plans match ${PLANS_URL} and render on /pricing beside the shared homepage estimate, with the limits ${LIMITS_URL} serves; ${stating} of ${files.length} compare, guide and llms files say "${want}", as ${RATE_CARD_URL} serves`);
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) await main();
