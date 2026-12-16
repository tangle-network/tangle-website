// Fails the deploy when the plans the website states differ from the plans
// the identity service serves, or when the built pages do not render them:
// /pricing prints every feature whole, and the homepage matrix prints each
// feature's figure and condition in a cell that names the feature word for word.
import { readFile } from 'node:fs/promises';
import { PLANS, PLANS_URL, featureCellText, planPrice } from '../src/data/plans.mjs';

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
  const problems = [
    ...comparePlans(served),
    ...renderedMatrixProblems(await readFile('dist/client/index.html', 'utf8')).map((p) => `homepage: ${p}`),
    ...renderedPlanProblems(await readFile('dist/client/pricing/index.html', 'utf8')).map((p) => `/pricing: ${p}`),
  ];
  if (problems.length) {
    console.error(`check:plans failed:\n- ${problems.join('\n- ')}`);
    process.exit(1);
  }
  console.log(`check:plans ok: ${PLANS.length} plans match ${PLANS_URL} and render on the homepage and /pricing`);
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) await main();
