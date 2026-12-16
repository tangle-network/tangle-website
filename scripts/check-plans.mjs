// Fails the deploy when the plans the website states differ from the plans
// the identity service serves, or when the built pages do not render them:
// /pricing prints every feature whole, and the homepage matrix prints each
// feature's figure and condition in a cell that names the feature word for word.
// It also fails when a built compare page, guide, llms.txt or llms-full.txt states a first top-up other than the one
// the Sandbox rate card serves.
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { PLANS, PLANS_URL, RATE_CARD_URL, featureCellText, fetchFirstTopupMinUsd, formatUsdCents, planPrice } from '../src/data/plans.mjs';
import { LIMITS_URL, LIMIT_ROWS, fetchPlanLimits } from '../src/data/plan-limits.mjs';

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

/** /pricing: each plan card says each of its features whole. */
export function renderedPlanProblems(html) {
  const text = visibleText(html);
  const problems = [];
  for (const plan of PLANS) {
    if (!html.includes(`data-plan="${plan.id}"`)) problems.push(`the page has no plan card for ${plan.id}`);
    if (!text.includes(planPrice(plan))) problems.push(`the page does not print ${plan.name}'s price ${planPrice(plan)}`);
    for (const feature of plan.features) if (!text.includes(feature)) problems.push(`the page does not say: ${feature}`);
  }
  return problems;
}

/** /pricing: the plan-limits table has exactly one cell per row and plan, each printing what the served limits say. */
export function renderedLimitProblems(html, limits) {
  const problems = [];
  const cells = new Map();
  for (const m of html.matchAll(/<td\b[^>]*\sdata-limit="([^"]+)"[^>]*>([\s\S]*?)<\/td>/g)) {
    if (cells.has(m[1])) problems.push(`the limits table has two cells for ${m[1]}`);
    cells.set(m[1], visibleText(m[2]));
  }
  for (const [row, label, cell] of LIMIT_ROWS) {
    for (const l of limits) {
      const key = `${row}:${l.id}`;
      const want = cell(l);
      if (!cells.has(key)) problems.push(`the limits table has no "${label}" cell for ${l.name}`);
      else if (cells.get(key) !== want) problems.push(`"${label}" for ${l.name} prints "${cells.get(key)}"; ${LIMITS_URL} and ${PLANS_URL} say "${want}"`);
      cells.delete(key);
    }
  }
  for (const key of cells.keys()) problems.push(`the limits table has a cell ${key} that no served limit backs`);
  return problems;
}

/**
 * Homepage: each plan has its column and price, and each of its features has a cell whose
 * data-plan-feature is the feature word for word and whose visible text is exactly that feature's
 * figure and condition. A cell naming a feature no plan has, or printing anything else, fails.
 */
export function renderedMatrixProblems(html) {
  const text = visibleText(html);
  const problems = [];
  const cells = featureCells(html);
  const expected = new Map();
  for (const plan of PLANS) {
    if (!html.includes(`data-plan="${plan.id}"`)) problems.push(`the page has no plan column for ${plan.id}`);
    if (!text.includes(planPrice(plan))) problems.push(`the page does not print ${plan.name}'s price ${planPrice(plan)}`);
    for (const feature of plan.features) expected.set(feature, (expected.get(feature) ?? 0) + 1);
  }
  for (const [feature, count] of expected) {
    const found = cells.filter((cell) => cell.feature === feature).length;
    if (found !== count) problems.push(`the page has ${found} cell(s) for "${feature}", the plans state it ${count} time(s)`);
  }
  for (const cell of cells) {
    if (!expected.has(cell.feature)) { problems.push(`a cell names "${cell.feature}", which no plan states`); continue; }
    const want = featureCellText(cell.feature);
    if (cell.text !== want) problems.push(`the cell for "${cell.feature}" prints "${cell.text}", not "${want}"`);
  }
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
  const pricingHtml = await readFile('dist/client/pricing/index.html', 'utf8');
  const problems = [
    ...comparePlans(served),
    ...renderedLimitProblems(pricingHtml, limits).map((p) => `/pricing limits: ${p}`),
    ...renderedMatrixProblems(await readFile('dist/client/index.html', 'utf8')).map((p) => `homepage: ${p}`),
    ...renderedPlanProblems(pricingHtml).map((p) => `/pricing: ${p}`),
    ...firstTopupProblems(files, topup),
  ];
  if (problems.length) {
    console.error(`check:plans failed:\n- ${problems.join('\n- ')}`);
    process.exit(1);
  }
  const want = `prepaid credit, from ${formatUsdCents(Math.round(topup * 100))}`;
  const stating = files.filter(([path, raw]) => (path.endsWith('.html') ? visibleText(raw) : raw).includes(want)).length;
  console.log(`check:plans ok: ${PLANS.length} plans match ${PLANS_URL} and render on the homepage and /pricing, with the limits ${LIMITS_URL} serves; ${stating} of ${files.length} compare, guide and llms files say "${want}", as ${RATE_CARD_URL} serves`);
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) await main();
