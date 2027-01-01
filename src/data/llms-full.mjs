/**
 * Builds https://tangle.tools/llms.txt and https://tangle.tools/llms-full.txt.
 *
 * llms.txt is src/data/llms.md with its {{FACTS}} line filled in from plans.mjs, the live Sandbox rate card and
 * src/data/benchmarks/sandbox.json (src/pages/llms.txt.ts). llms-full.txt is everything a model needs from the hub in
 * one plain-text file (src/pages/llms-full.txt.ts). Both are generated at build time from the site's own sources, so
 * they cannot drift from them: src/data/llms.md, public/agent-setup.md, public/.well-known/tangle-products.json, src/data/plans.mjs,
 * src/data/compare.json, src/data/blogSeries.json and the live Sandbox rate card that /pricing also reads at build time.
 * `pnpm check:llms` rebuilds it from the same sources and fails when the built file differs.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PLANS, PLANS_URL, RATE_CARD_URL, firstTopupFrom, firstTopupSentence, planPrice, formatUsdCents, shownFeatures } from './plans.mjs';
import { DISAMBIGUATION, DISCO_SUMMARY } from './organization.mjs';
import { rateLabel, sandboxPriceSentence } from './sandbox-hour.mjs';
import { routerCatalogSentence } from './router-catalog.mjs';
import { e2bBill } from './e2b-bill.mjs';
import { limitsLine } from './plan-limits.mjs';
import { uploadLimitsText } from './sandbox-limits.mjs';
import { ROUTER_BILLING, PROVIDER_KEY } from './router-billing.mjs';
import { recordDates, startTimings } from './benchmarks/timing.mjs';
import { startRows } from './benchmarks/starts.mjs';
import { NEW_SANDBOX, newSandboxMeasures } from './benchmarks/measures.mjs';
import { lifecycleSentence } from './benchmarks/lifecycle.mjs';
import { startNowMarkdown } from './start-now.mjs';
import { ANSWER_PAGES } from './answer-pages.mjs';
import { checkedRates } from './rate-check.mjs';

export { RATE_CARD_URL };
const SITE = 'https://tangle.tools';

/** The live Sandbox rate card's general pool, as /pricing reads it, with the card's firstTopupMinUsd beside it. */
export async function fetchRates() {
  const response = await fetch(RATE_CARD_URL, { headers: { accept: 'application/json' } });
  if (!response.ok) throw new Error(`${RATE_CARD_URL} returned ${response.status}`);
  const card = await response.json();
  return { ...checkedRates(card.pools.general), firstTopupMinUsd: firstTopupFrom(card) };
}

/** Demote every Markdown heading outside fenced code by one level, so a whole file nests under one section. */
export function demote(markdown) {
  let fenced = false;
  return markdown.split('\n').map((line) => {
    if (/^```/.test(line)) fenced = !fenced;
    return !fenced && /^#{1,5} /.test(line) ? `#${line}` : line;
  }).join('\n');
}

/** The figures in llms.txt's "Evaluating Tangle" section, one bullet per fact. */
export function factLines({ rates, benchmarks, limits, router }) {
  const plans = PLANS.map((plan) => {
    const credit = plan.creditsPerMonth ? ` including ${formatUsdCents(plan.creditsPerMonth)} of usage` : '';
    return `${plan.name} ${planPrice(plan)} a month${credit} (${shownFeatures(plan).map((f) => f.text).join('; ')})`;
  });
  // Each timing carries what /benchmarks says beside it, so a model quoting the number quotes what it counts.
  const timings = ['New sandbox', 'First command', 'First reply, all agents'].flatMap((label) => {
    const words = startTimings(startRows(benchmarks.headline, label));
    return words ? [`${label} had ${words}.${label === NEW_SANDBOX ? ` ${newSandboxMeasures}` : ''}`] : [];
  });
  const { samples, runs, runtime, cells } = benchmarks.window;
  if (!cells.length || !runs || !samples) throw new Error('llms: incomplete benchmark window');
  return [
    `- Plans: ${plans.join('. ')}. Plan list: https://tangle.tools/pricing/`,
    limitsLine(limits),
    `- Sandbox rates: ${rateLabel(rates.cpuCoreHourUsd)} per vCPU-hour, ${rateLabel(rates.memoryGBHourUsd)} per GB-hour of memory and ${rateLabel(rates.diskGBHourUsd)} per GB-hour of disk, charged per second while a sandbox runs and never below $${rates.minChargeHourUsd.toFixed(2)} an hour.`,
    `- ${sandboxPriceSentence(rates)} Choose your own machine at https://tangle.tools/pricing/.`,
    ...(router ? [`- ${routerCatalogSentence(router)}`] : []),
    [
      `- Production benchmarks (${recordDates(benchmarks.window, 'iso')}).`,
      `${samples.toLocaleString('en-US')} measurements from ${runs} test-suite ${runs === 1 ? 'run' : 'runs'} on ${runtime === 'firecracker' ? 'Firecracker microVMs' : 'Docker containers'}.`,
      ...timings,
      `First replies used ${benchmarks.reply_models.join(' and ')} to simulate a model reply.`,
      `Regions measured include ${cells.join(' and ')}. See https://tangle.tools/benchmarks/`,
    ].join(' '),
    `- Stop and resume: ${lifecycleSentence}`,
  ];
}

export const CATALOG_PATH = 'public/.well-known/tangle-products.json';

const pkg = (repo) => (repo.package ? `\`${repo.package}\`` : 'no npm package');

/** One "Open source" line per catalog `open_source` entry, in catalog order (most useful first). */
export function openSourceLines(catalog) {
  const closed = catalog.closed_source_packages.map((p) => `\`${p.package}\` (${p.does}${p.registry ? `, from ${p.registry}` : ''})`);
  return [
    ...catalog.open_source.map((repo) => `- [${repo.name}](${repo.repo}): ${pkg(repo)}. ${repo.does}`),
    `- Not open source, installed from npm or PyPI: ${closed.join('; ')}.`,
  ];
}

/** The one line a pillar section gives its open-source repos, from the catalog entries tagged with that pillar. */
export function pillarRepoLine(catalog, pillar) {
  const repos = catalog.open_source.filter((repo) => repo.pillar === pillar);
  if (!repos.length) throw new Error(`${CATALOG_PATH} has no open_source entry for the pillar "${pillar}"`);
  return `- Open source: ${repos.map((repo) => `[${repo.name}](${repo.repo}) (${pkg(repo)})`).join(', ')}`;
}

/** Apps outside the four pillars, on one Optional line: every catalog product with priority "other" that has its own site. */
export function otherAppsLine(catalog) {
  const apps = catalog.products.filter((p) => p.priority === 'other' && p.kind === 'product' && !p.url.startsWith(SITE));
  const app = (p) => {
    const notes = [p.agent_setup && `setup ${p.agent_setup}`, p.package && `CLI \`${p.package}\``].filter(Boolean);
    return `[${p.name}](${p.url})${notes.length ? ` (${notes.join(', ')})` : ''}`;
  };
  const named = apps.map(app);
  return `- [Other Tangle apps](${SITE}/.well-known/tangle-products.json): apps built on the same infrastructure, not needed to set up an agent: ${named.slice(0, -1).join(', ')} and ${named.at(-1)}`;
}

/** One line per /compare/<rival>/ page, from src/data/compare.json, the list that page route is built from. */
export function compareLines(compare) {
  return compare.rivals.map((rival) => `- [Tangle vs ${rival.name}](${SITE}/compare/${rival.slug}/): ${[rival.sell.headline, rival.llms].filter(Boolean).join(' ')}`);
}

/** One line per /answers/ page, from src/data/answer-pages.mjs, the list that page route is built from. */
export function answerLines() {
  return ANSWER_PAGES.map((page) => `- [${page.title}](${SITE}/answers/${page.slug}/): Markdown copy ${SITE}/answers/${page.slug}.md`);
}

/**
 * The served llms.txt: src/data/llms.md with {{FACTS}} replaced by factLines, {{COMPARE}} and {{ANSWERS}} by every
 * comparison and answer page, {{FIRST_TOPUP}} by the rate card's first
 * top-up, {{UPLOAD_LIMITS}} by src/data/sandbox-limits.mjs, and the repo and app lists ({{REPOS:<pillar>}},
 * {{OPEN_SOURCE}}, {{OTHER_APPS}}) by the product catalog, closed by the tagged Start now block (left off when
 * llms-full.txt embeds it, which closes with its own).
 */
export function renderLlms({ root = process.cwd(), rates, limits, router, startNow = true }) {
  const template = read(root, 'src/data/llms.md');
  if (!router) throw new Error('renderLlms requires the Router catalog counts');
  if (!template.includes('{{FACTS}}\n')) throw new Error('src/data/llms.md has no {{FACTS}} line');
  for (const token of ['{{DISAMBIGUATION}}', '{{ROUTER_CATALOG}}', '{{DISCO_SUMMARY}}', '{{COMPARE}}', '{{ANSWERS}}']) {
    if (!template.includes(token)) throw new Error(`src/data/llms.md has no ${token}`);
  }
  if (!template.includes('{{FIRST_TOPUP}}')) throw new Error('src/data/llms.md has no {{FIRST_TOPUP}}');
  const benchmarks = JSON.parse(read(root, 'src/data/benchmarks/sandbox.json'));
  if (!template.includes('{{UPLOAD_LIMITS}}')) throw new Error('src/data/llms.md has no {{UPLOAD_LIMITS}}');
  const catalog = JSON.parse(read(root, CATALOG_PATH));
  for (const name of ['{{OPEN_SOURCE}}', '{{OTHER_APPS}}', ...catalog.pillars.map((p) => `{{REPOS:${p.id}}}`)]) {
    if (!template.includes(name)) throw new Error(`src/data/llms.md has no ${name}`);
  }
  const text = template
    .replace('{{FACTS}}\n', `${factLines({ rates, benchmarks, limits, router }).join('\n')}\n`)
    .replaceAll('{{DISAMBIGUATION}}', DISAMBIGUATION)
    .replaceAll('{{ROUTER_CATALOG}}', () => routerCatalogSentence(router))
    .replaceAll('{{DISCO_SUMMARY}}', DISCO_SUMMARY)
    .replace('{{E2B_BILL}}', () => e2bBill(rates, rates.firstTopupMinUsd).summary)
    .replace('{{COMPARE}}', () => compareLines(JSON.parse(read(root, 'src/data/compare.json'))).join('\n'))
    .replace('{{ANSWERS}}', () => answerLines().join('\n'))
    .replace('{{FIRST_TOPUP}}', firstTopupSentence(rates.firstTopupMinUsd))
    .replace('{{UPLOAD_LIMITS}}', uploadLimitsText())
    .replace('{{OPEN_SOURCE}}', openSourceLines(catalog).join('\n'))
    .replace('{{OTHER_APPS}}', otherAppsLine(catalog))
    .replace(/\{\{REPOS:([a-z-]+)\}\}/g, (_, pillar) => pillarRepoLine(catalog, pillar));
  return startNow ? `${text.trimEnd()}\n\n${startNowMarkdown('llms-txt', { heading: false })}` : text;
}

/** agent-setup.md without its closing Start now block, for llms-full.txt, which closes with its own. */
const withoutStartNow = (markdown) => markdown.replace(/\n## Start now\n[\s\S]*$/, '\n');

const stripFrontmatter = (markdown) => markdown.replace(/^---\n[\s\S]*?\n---\n+/, '');
const read = (root, path) => readFileSync(join(root, path), 'utf8');

function productSection(catalog) {
  const fields = [
    ['Status', 'status'], ['Role', 'role'], ['Site', 'url'], ['Setup skill', 'agent_setup'], ['llms.txt', 'llms'],
    ['Manifest', 'manifest'], ['API', 'api'], ['App', 'app'], ['OpenAPI', 'openapi'], ['Package', 'package'], ['CLI', 'cli'], ['Key', 'key'], ['Plans', 'plans'],
  ];
  const byId = new Map(catalog.products.map((p) => [p.id, p]));
  const out = ['## Products', '', `From ${SITE}/.well-known/tangle-products.json, grouped by the four things to set up, in order.`, ''];
  const full = (product, level = '###') => {
    out.push(`${level} ${product.name}`, '', product.does, '');
    for (const [label, key] of fields) if (product[key]) out.push(`- ${label}: ${product[key]}`);
    out.push('');
  };
  for (const pillar of catalog.pillars) {
    out.push(`### ${pillar.name}`, '', pillar.summary, '');
    for (const id of pillar.products) {
      const product = byId.get(id);
      if (!product) throw new Error(`${CATALOG_PATH}: pillar ${pillar.id} names the unknown product ${id}`);
      full(product, '####');
    }
  }
  const inPillar = new Set(catalog.pillars.flatMap((pillar) => pillar.products));
  for (const product of catalog.products.filter((p) => p.priority === 'primary' && !inPillar.has(p.id))) full(product);
  out.push('### Other Tangle apps', '', 'Apps built on the same infrastructure. None is needed to set up an agent on Tangle.', '');
  // Libraries with priority "other" (Agent Eval) are listed under Open source instead.
  for (const product of catalog.products.filter((p) => p.priority === 'other' && p.kind !== 'library')) {
    out.push(`- ${product.name} (${product.status}): ${product.does} ${product.url}${product.agent_setup ? ` Setup: ${product.agent_setup}` : ''}`);
  }
  out.push('');
  return out;
}

function pricingSection(rates, limits) {
  const out = ['## Plans and pricing', '', `Plans from src/data/plans.mjs, which the deploy checks against ${PLANS_URL}. The same plans are on ${SITE}/pricing/.`, ''];
  for (const plan of PLANS) {
    out.push(`### ${plan.name} (id \`${plan.id}\`): ${planPrice(plan)} a month`, '');
    if (plan.creditsPerMonth) out.push(`- Includes ${formatUsdCents(plan.creditsPerMonth)} of usage credit each month`);
    for (const { text } of shownFeatures(plan)) out.push(`- ${text}`);
    out.push('');
  }
  out.push(
    '### Plan limits',
    '',
    limitsLine(limits),
    '',
    '### Sandbox usage rates',
    '',
    `From ${RATE_CARD_URL} when this file was built; read that URL for the current values.`,
    'A running sandbox accrues per second: vCPU x CPU rate + memory GB x memory rate + disk GB x disk rate, never below the minimum hourly charge.',
    '',
    `- CPU: ${rateLabel(rates.cpuCoreHourUsd)} per vCPU-hour`,
    `- Memory: ${rateLabel(rates.memoryGBHourUsd)} per GB-hour`,
    `- Disk: ${rateLabel(rates.diskGBHourUsd)} per GB-hour`,
    `- Minimum: $${rates.minChargeHourUsd.toFixed(2)} an hour`,
    '',
    '### Model usage',
    '',
    `Tangle Router bills per input and output token. ${ROUTER_BILLING} ${PROVIDER_KEY} See https://router.tangle.tools/pricing.`,
    '',
    `${firstTopupSentence(rates.firstTopupMinUsd)}. Credit comes from the owner's billing page (https://id.tangle.tools/app/billing) or from an invitation credit link.`,
    '',
  );
  return out;
}

function compareSection(compare) {
  const out = ['## Compare', '', `Tangle Sandbox against other sandbox providers, from src/data/compare.json. Index: ${SITE}/compare/`, ''];
  for (const rival of compare.rivals) {
    out.push(`### Tangle vs ${rival.name}`, '', `${SITE}/compare/${rival.slug}/`, '', `${rival.sell.headline} ${rival.sell.summary}`, '');
  }
  out.push('### What every Tangle sandbox includes', '');
  for (const row of Object.values(compare.tangle)) out.push(`- ${row.label}: ${row.text} (${row.src})`);
  out.push('');
  return out;
}

/** The series slugs that have a page: those a published post names, slugged as src/data/blogSeries.ts does. */
function seriesWithPosts(root) {
  const dir = join(root, 'src/content/blog');
  const slugs = new Set();
  for (const file of readdirSync(dir).filter((name) => /\.mdx?$/.test(name))) {
    const front = readFileSync(join(dir, file), 'utf8').split(/^---\s*$/m)[1] ?? '';
    const name = /^series:\s*['"]?(.+?)['"]?\s*$/m.exec(front)?.[1];
    if (!name || /^draft:\s*true/m.test(front)) continue;
    slugs.add(name.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''));
  }
  return slugs;
}

function seriesSection(series, published) {
  const out = ['## Blog series', '', `From src/data/blogSeries.json. All posts: ${SITE}/blog/`, ''];
  for (const [slug, details] of Object.entries(series)) {
    if (!published.has(slug)) continue;
    out.push(`- [${details.title}](${SITE}/blog/series/${slug}/): ${details.description}`);
  }
  out.push('');
  return out;
}

/** The whole llms-full.txt text. `root` is the repository root; `rates` is the Sandbox rate card's general pool. */
export function buildLlmsFull({ root = process.cwd(), rates, limits, router }) {
  const llms = renderLlms({ root, rates, limits, router, startNow: false });
  const [, title, rest] = /^(# [^\n]+)\n+([\s\S]*)$/.exec(llms) ?? [];
  if (!title) throw new Error('src/data/llms.md must start with an H1');
  const catalog = JSON.parse(read(root, 'public/.well-known/tangle-products.json'));
  const compare = JSON.parse(read(root, 'src/data/compare.json'));
  const series = JSON.parse(read(root, 'src/data/blogSeries.json'));
  const setup = withoutStartNow(stripFrontmatter(read(root, 'public/agent-setup.md')));
  const summary = /^>[^\n]*/m.exec(rest)[0];
  return [
    `${title}: full text`,
    '',
    summary,
    '',
    `This file is ${SITE}/llms.txt followed by the hub setup skill, the product catalog, plans and pricing, comparisons and blog series, built from the site's sources each deploy. Each product's own llms.txt and setup skill hold its full API.`,
    '',
    '## Hub index (llms.txt)',
    '',
    demote(rest.replace(/^>[^\n]*\n+/, '')).trim(),
    '',
    '## Setup skill (agent-setup.md)',
    '',
    `Served at ${SITE}/agent-setup.md.`,
    '',
    demote(setup).replace(/^## Set up Tangle\n+/, '').trim(),
    '',
    ...productSection(catalog),
    ...pricingSection(rates, limits),
    ...compareSection(compare),
    ...seriesSection(series, seriesWithPosts(root)),
    startNowMarkdown('llms-full-txt'),
  ].join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}
