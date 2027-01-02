#!/usr/bin/env node
// Checks the files agents read first: llms.txt, llms-full.txt, agent-setup.md and the /.well-known manifests.
//
//   node scripts/check-llms.mjs        after `astro build`: fails on a broken link, a wrong content type, an
//                                      llms.txt that breaks the llmstxt.org shape, a stale llms-full.txt, an
//                                      llms.txt whose four setup sections or Open source list disagree with the
//                                      product catalog (catalogProblems), an llms.txt that leaves out a /compare/
//                                      or /answers/ page the sitemap lists (sitemapProblems), or a copy of the
//                                      agent prompt that differs from src/data/agent-prompt.mjs
//   node scripts/check-llms.mjs live   after a deploy: the served files answer 200 with the right content type
//                                      and match this checkout's build
//
// A link is broken when it answers 404 or 410 or its host does not resolve, or when a .txt, .md or .json link
// answers with an HTML page. A 5xx or a timeout is printed and does not fail, so a product's outage does not
// block this site's deploy.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join } from 'node:path';
import { AGENT_PROMPT } from '../src/data/agent-prompt.mjs';
import { PLANS } from '../src/data/plans.mjs';
import { SANDBOX_SDK, UPLOAD_LIMITS } from '../src/data/sandbox-limits.mjs';
import { buildLlmsFull, fetchRates, renderLlms } from '../src/data/llms-full.mjs';
import { fetchRouterCatalog } from '../src/data/router-catalog.mjs';
import { jsonLdProblems } from '../src/data/schema.mjs';
import { fetchPlanLimits } from '../src/data/plan-limits.mjs';
import { startNowMarkdown } from '../src/data/start-now.mjs';

const ORIGIN = 'https://tangle.tools';
const DIST = 'dist/client';
const UA = 'tangle-llms-check/1 (+https://github.com/tangle-network/tangle-website)';

/** The files this check owns, with the content type each must be served as. */
export const FILES = [
  { path: '/llms.txt', type: 'text/plain' },
  { path: '/llms-full.txt', type: 'text/plain' },
  { path: '/agent-setup.md', type: 'text/markdown' },
  { path: '/.well-known/tangle-agent.json', type: 'application/json' },
  { path: '/.well-known/tangle-products.json', type: 'application/json' },
  { path: '/.well-known/tangle-browser-agent.json', type: 'application/json' },
  { path: '/.well-known/ai-catalog.json', type: 'application/json' },
];

/** Endpoints the files name as needing a key: they must answer 401 without one, which proves they exist. */
const NEEDS_KEY = new Set(['https://router.tangle.tools/v1/models', 'https://id.tangle.tools/v1/hub']);
/** API base URLs the files name so a client can be pointed at them; they are not pages, and their routes are checked instead. */
const API_BASES = new Set(['https://router.tangle.tools/v1']);
/** POST-only routes the files name or call with curl: a GET must answer 405, which proves the route exists. */
const POST_ONLY = new Set(['https://router.tangle.tools/v1/chat/completions', 'https://disco.tangle.tools/api/research/mcp']);

/**
 * Every http(s) URL in a text, minus placeholders and the POST endpoints the manifests describe.
 * Trailing punctuation, quotes and Markdown closers are not part of a URL.
 */
export function extractUrls(text) {
  const urls = new Set();
  // A "$schema" names a format and need not be a page.
  for (const match of text.replace(/"\$schema": "[^"]*"/g, '').matchAll(/(POST\s+)?(https?:\/\/[^\s"'`<>()\]\\]+)/g)) {
    if (match[1]) continue;
    const url = match[2].replace(/[.,;:!?]+$/, '');
    if (/[{}$]|example\.com/.test(url)) continue;
    urls.add(url);
  }
  return [...urls];
}

/** llmstxt.org shape: an H1, a one-paragraph blockquote summary, H2 sections of "- [Title](url)" links, Optional last. */
export function llmsFormatProblems(text) {
  const problems = [];
  const lines = text.split('\n');
  if (!/^# \S/.test(lines[0] ?? '')) problems.push('the first line is not an H1');
  if ((lines[1] ?? '') !== '') problems.push('the H1 is not followed by a blank line');
  if (!/^> \S/.test(lines[2] ?? '')) problems.push('the H1 is not followed by a "> " blockquote summary');
  if (/^>/.test(lines[3] ?? '')) problems.push('the blockquote summary is more than one line');
  const sections = [];
  let fenced = false;
  for (const line of lines) {
    if (/^```/.test(line)) fenced = !fenced;
    if (fenced) continue;
    if (/^## /.test(line)) sections.push({ title: line.slice(3).trim(), items: [] });
    else if (/^- /.test(line) && sections.length) sections.at(-1).items.push(line);
  }
  if (sections.at(-1)?.title !== 'Optional') problems.push('the last H2 is not "## Optional"');
  if (!sections.some((s) => s.items.some((i) => /^- \[[^\]]+\]\(https:\/\/[^)]+\)/.test(i)))) problems.push('no H2 section lists "- [Title](url)" links');
  for (const section of sections) {
    const links = section.items.filter((i) => /^- \[/.test(i));
    if (!links.length) continue;
    for (const item of links) if (!/^- \[[^\]]+\]\(https:\/\/[^)\s]+\)/.test(item)) problems.push(`"${section.title}" has a malformed link line: ${item.slice(0, 100)}`);
  }
  return problems;
}

/** llms.txt's H2 sections outside fenced code, in order, as { title, text }. */
export function llmsSections(text) {
  const sections = [];
  let fenced = false;
  for (const line of text.split('\n')) {
    if (/^```/.test(line)) fenced = !fenced;
    if (!fenced && /^## /.test(line)) sections.push({ title: line.slice(3).trim(), text: '' });
    else if (sections.length) sections.at(-1).text += `${line}\n`;
  }
  return sections;
}

/**
 * The product catalog's emphasis, held against llms.txt and agent-setup.md:
 * - the catalog's pillars are llms.txt's H2s right after "Start here", in catalog order;
 * - each pillar's products are named (site and setup skill) in that pillar's section, and carry priority "primary";
 * - every other "primary" product is named somewhere in llms.txt;
 * - a product with priority "other" stays named in llms.txt, so its links keep working, but in no pillar section;
 * - every open_source repo is in the "Open source" section;
 * - agent-setup.md names each pillar product's setup skill, and no setup skill the catalog lacks.
 */
export function catalogProblems(catalog, llms, setup) {
  const problems = [];
  const sections = llmsSections(llms);
  const titles = sections.map((s) => s.title);
  const section = (title) => sections.find((s) => s.title === title)?.text ?? '';
  const pillars = catalog.pillars ?? [];
  const start = titles.indexOf('Start here');
  const order = titles.slice(start + 1, start + 1 + pillars.length);
  if (start < 0) problems.push('llms.txt has no "## Start here" section');
  else if (order.join('|') !== pillars.map((p) => p.name).join('|')) problems.push(`llms.txt's sections after "Start here" are ${order.join(', ')}; the catalog's pillars are ${pillars.map((p) => p.name).join(', ')}`);
  const byId = new Map(catalog.products.map((p) => [p.id, p]));
  const pillarText = pillars.map((p) => section(p.name)).join('\n');
  for (const pillar of pillars) {
    for (const id of pillar.products) {
      const product = byId.get(id);
      if (!product) { problems.push(`the catalog's ${pillar.name} pillar names the unknown product ${id}`); continue; }
      if (product.priority !== 'primary' || product.pillar !== pillar.id) problems.push(`${product.name} is in the ${pillar.name} pillar but has priority ${product.priority} and pillar ${product.pillar}`);
      for (const key of ['url', 'agent_setup']) {
        if (product[key] && !section(pillar.name).includes(product[key])) problems.push(`llms.txt's ${pillar.name} section does not name ${product.name}'s ${key} ${product[key]}`);
      }
      if (product.agent_setup && !setup.includes(product.agent_setup)) problems.push(`agent-setup.md does not name ${product.name}'s setup skill ${product.agent_setup}`);
    }
  }
  for (const product of catalog.products) {
    if (!['primary', 'other'].includes(product.priority)) problems.push(`${product.name} has priority ${product.priority}, not "primary" or "other"`);
    for (const key of ['url', 'agent_setup']) {
      if (product[key] && !llms.includes(product[key])) problems.push(`llms.txt does not name ${product.name}'s ${key} ${product[key]}`);
      if (product.priority === 'other' && product[key] && pillarText.includes(product[key])) problems.push(`${product.name} has priority "other" but a pillar section of llms.txt names its ${key} ${product[key]}`);
    }
  }
  for (const repo of catalog.open_source ?? []) {
    if (!section('Open source').includes(`(${repo.repo})`)) problems.push(`llms.txt's Open source section does not list ${repo.repo}`);
  }
  const known = new Set(catalog.products.map((p) => p.agent_setup).filter(Boolean));
  for (const url of extractUrls(setup).filter((u) => u.endsWith('/agent-setup.md') && u !== `${ORIGIN}/agent-setup.md`)) {
    if (!known.has(url)) problems.push(`agent-setup.md names ${url}, which the product catalog does not list`);
  }
  return problems;
}

/** Sitemap sections whose every page llms.txt must name, so an engine reading llms.txt finds each one. */
export const LISTED_IN_LLMS = ['/compare/', '/answers/'];

/** Each sitemap page under LISTED_IN_LLMS that llms.txt does not name as a URL. */
export function sitemapProblems(sitemaps, llms) {
  const named = new Set(extractUrls(llms));
  const pages = sitemaps.flatMap((xml) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]));
  const listed = pages.filter((url) => LISTED_IN_LLMS.some((prefix) => new URL(url).pathname.startsWith(prefix)));
  if (!listed.length) return [`the sitemap has no page under ${LISTED_IN_LLMS.join(' or ')}`];
  return listed.filter((url) => !named.has(url)).map((url) => `llms.txt does not name ${url}, which the sitemap lists`);
}

/** The setup guide and manifest must recommend the same narrow request as the copy button. */
export function signupProblems(signup, setup) {
  const problems = [];
  const { url, sha256 } = signup?.client ?? {};
  const { products, budget_usd: cap } = signup?.recommended_request ?? {};
  if (!/^[a-f0-9]{64}$/.test(sha256) || url !== `https://id.tangle.tools/agent/tangle-signup.${sha256}.mjs`
      || !setup.includes(`](${url})`) || !setup.includes(`!=="${sha256}"`)) {
    problems.push('The signup download and its SHA-256 must match the Tangle ID client in the manifest.');
  }
  const command = setup.split('\n').find(line => line.startsWith('node tangle-signup.mjs start '));
  const flags = `--products ${Array.isArray(products) ? products.join(',') : ''} --budget-usd ${cap}`;
  const cliCommand = 'tangle signup sandbox --budget-usd 1 --json';
  if (!Array.isArray(products) || products.length !== 1 || products[0] !== 'sandbox' || cap !== 1
      || !command?.endsWith(flags) || !AGENT_PROMPT.includes(cliCommand) || !setup.split('\n').includes(cliCommand)) {
    problems.push('The trial prompt, command and manifest must all request Sandbox alone with a $1 lifetime cap.');
  }
  if (setup.includes('/cross-site/device/poll')) problems.push('Link to the Tangle ID client instead of embedding a polling script.');
  return problems;
}

/** Each copy of the agent prompt must be src/data/agent-prompt.mjs word for word. */
export function promptProblems(files) {
  return Object.entries(files).filter(([, text]) => !text.includes(AGENT_PROMPT)).map(([name]) => `${name} does not quote the agent prompt in src/data/agent-prompt.mjs word for word`);
}

const decodeHtml = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&amp;/g, '&');

/** The content types public/_headers sets for each file that is not JSON (Pages infers JSON from the extension). */
export function headerProblems(headers) {
  const problems = [];
  for (const file of FILES.filter((f) => f.type !== 'application/json')) {
    const block = new RegExp(`^${file.path.replace(/[.]/g, '\\.')}\\n\\s+Content-Type: ${file.type}; charset=utf-8`, 'm');
    if (!block.test(headers)) problems.push(`public/_headers does not serve ${file.path} as ${file.type}; charset=utf-8`);
  }
  return problems;
}

/** /pricing's SoftwareApplication data offers each plan at the price plans.mjs states. */
export function offerProblems(html) {
  const blocks = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  const nodes = blocks.flatMap((block) => block['@graph'] ?? [block]);
  const app = nodes.find((node) => node['@type'] === 'SoftwareApplication' && node['@id'] === 'https://tangle.tools/#sandbox-sdk');
  if (!app) return ['/pricing/ has no SoftwareApplication structured data'];
  return PLANS.flatMap((plan) => {
    const offer = app.offers.find((o) => o.name === plan.name);
    const want = (plan.monthlyPriceCents / 100).toFixed(2);
    return offer?.price === want ? [] : [`/pricing/ structured data offers ${plan.name} at ${offer?.price ?? 'no price'}, plans.mjs says ${want}`];
  });
}

/**
 * src/data/llms.md types no byte size: sizes come from src/data/sandbox-limits.mjs (checked against the SDK) or the
 * generated plan facts, so a stale docs page cannot be copied in.
 */
export function typedSizeProblems(template) {
  return [...template.matchAll(/\b\d+(?:\.\d+)?\s?(?:bytes|KiB|MiB|GiB|TiB|KB|MB|GB|TB)\b/g)]
    .map((m) => `src/data/llms.md types the size "${m[0]}"; state it in src/data/sandbox-limits.mjs and print it from there`);
}

/** Files of an npm tarball (gzip of ustar), as { path: text }, for paths the filter keeps. */
export function untar(gzipped, keep) {
  const tar = gunzipSync(gzipped);
  const files = {};
  for (let at = 0; at + 512 <= tar.length;) {
    const header = tar.subarray(at, at + 512);
    if (header.every((b) => b === 0)) break;
    const field = (from, to) => header.subarray(from, to).toString('utf8').replace(/\0.*$/s, '');
    const path = [field(345, 500), field(0, 100)].filter(Boolean).join('/');
    const size = parseInt(field(124, 136).trim() || '0', 8);
    if (keep(path)) files[path] = tar.subarray(at + 512, at + 512 + size).toString('utf8');
    at += 512 + Math.ceil(size / 512) * 512;
  }
  return files;
}

/** Evaluates each NAME = a * b * OTHER constant in the given sources; names may carry a bundler's $n suffix. */
export function byteConstants(sources) {
  const raw = new Map();
  for (const text of sources) {
    for (const m of text.matchAll(/\b([A-Z][A-Z0-9_]*)(?:\$\d+)?\s*=\s*((?:\d+|[A-Z][A-Z0-9_]*(?:\$\d+)?)(?:\s*\*\s*(?:\d+|[A-Z][A-Z0-9_]*(?:\$\d+)?))*)\s*[;,\n]/g)) {
      if (!raw.has(m[1])) raw.set(m[1], m[2]);
    }
  }
  const value = (name, depth = 0) => {
    const expr = raw.get(name);
    if (expr === undefined || depth > 8) return undefined;
    return expr.split('*').map((t) => t.trim().replace(/\$\d+$/, '')).reduce((product, token) => {
      const n = /^\d+$/.test(token) ? Number(token) : value(token, depth + 1);
      return product === undefined || n === undefined ? undefined : product * n;
    }, 1);
  };
  return (name) => value(name);
}

/** Each UPLOAD_LIMITS value against the same-named constant in the latest published Sandbox SDK. */
export async function sdkLimitProblems() {
  const meta = await (await fetch(`https://registry.npmjs.org/${SANDBOX_SDK.replace('/', '%2f')}/latest`, { headers: { 'user-agent': UA } })).json();
  const tarball = Buffer.from(await (await fetch(meta.dist.tarball, { headers: { 'user-agent': UA } })).arrayBuffer());
  const lookup = byteConstants(Object.values(untar(tarball, (p) => /^package\/dist\/.*\.js$/.test(p))));
  return Object.values(UPLOAD_LIMITS).flatMap(({ constant, bytes }) => {
    const shipped = lookup(constant);
    if (shipped === undefined) return [`${SANDBOX_SDK}@${meta.version} has no ${constant}; update src/data/sandbox-limits.mjs`];
    return shipped === bytes ? [] : [`src/data/sandbox-limits.mjs says ${constant} is ${bytes} bytes; ${SANDBOX_SDK}@${meta.version} ships ${shipped}`];
  });
}

async function probe(url) {
  let last = { status: 0, error: 'no attempt' };
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await fetch(url, { redirect: 'follow', headers: { 'user-agent': UA }, signal: AbortSignal.timeout(20000) });
      await response.body?.cancel();
      last = { status: response.status, type: response.headers.get('content-type') ?? '' };
      if (response.status < 500) return last;
    } catch (error) {
      last = { status: 0, error: String(error.cause?.code ?? error.name) };
      if (last.error === 'ENOTFOUND') return last;
    }
    await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
  }
  return last;
}

function localTarget(url) {
  const path = decodeURIComponent(new URL(url).pathname);
  const base = join(DIST, path);
  return [base, join(base, 'index.html'), `${base}.html`].find((p) => existsSync(p) && statSync(p).isFile());
}

/** Resolves every URL: tangle.tools pages against the build, everything else over the network. */
async function linkProblems(urlsByFile) {
  const from = new Map();
  for (const [file, urls] of Object.entries(urlsByFile)) for (const url of urls) from.set(url, [...(from.get(url) ?? []), file]);
  const problems = [], warnings = [];
  const queue = [...from.keys()];
  const expectText = (url) => /\.(txt|md|json)$/.test(new URL(url).pathname);
  await Promise.all(Array.from({ length: 8 }, async () => {
    for (let url = queue.shift(); url; url = queue.shift()) {
      const where = `(in ${from.get(url).join(', ')})`;
      if (API_BASES.has(url)) continue;
      if (new URL(url).origin === ORIGIN) {
        if (!localTarget(url)) problems.push(`${url} is not in the build ${where}`);
        continue;
      }
      const r = await probe(url);
      if (POST_ONLY.has(url)) { if (r.status !== 405) problems.push(`${url} should answer 405 to a GET, answered ${r.status || r.error} ${where}`); continue; }
      if (NEEDS_KEY.has(url)) { if (r.status !== 401) problems.push(`${url} should answer 401 without a key, answered ${r.status || r.error} ${where}`); continue; }
      if (r.status === 404 || r.status === 410 || r.error === 'ENOTFOUND') problems.push(`${url} answers ${r.status || r.error} ${where}`);
      else if (r.status >= 200 && r.status < 400 && expectText(url) && /text\/html/.test(r.type)) problems.push(`${url} answers an HTML page, not ${url.split('.').pop()} ${where}`);
      else if (r.status < 200 || r.status >= 400) warnings.push(`${url} answers ${r.status || r.error} ${where}`);
    }
  }));
  return { problems: problems.sort(), warnings: warnings.sort(), checked: from.size };
}

async function distMode() {
  const source = (path) => readFileSync(join('public', path), 'utf8');
  const built = (path) => readFileSync(join(DIST, path), 'utf8');
  const problems = [];
  for (const file of FILES) if (!existsSync(join(DIST, file.path))) problems.push(`${file.path} is not in the build`);
  if (problems.length) return fail(problems);

  const [rates, limits, router] = await Promise.all([fetchRates(), fetchPlanLimits(), fetchRouterCatalog()]);
  const generated = { '/llms.txt': renderLlms({ root: '.', rates, limits, router }), '/llms-full.txt': buildLlmsFull({ root: '.', rates, limits, router }) };
  const text = (path) => generated[path] ?? source(path);
  const llms = generated['/llms.txt'];
  const setup = source('agent-setup.md');
  const catalog = JSON.parse(source('.well-known/tangle-products.json'));
  for (const file of FILES) {
    if (built(file.path) !== text(file.path)) problems.push(generated[file.path] ? `the built ${file.path} is stale: it differs from src/data/llms-full.mjs run on the current sources` : `the built ${file.path} differs from public${file.path}`);
    if (file.type === 'application/json') { try { JSON.parse(source(file.path)); } catch (error) { problems.push(`public${file.path} is not valid JSON: ${error.message}`); } }
  }
  problems.push(...llmsFormatProblems(llms).map((p) => `llms.txt: ${p}`));
  problems.push(...catalogProblems(catalog, llms, setup));
  problems.push(...sitemapProblems(readdirSync(DIST).filter((name) => /^sitemap-\d+\.xml$/.test(name)).map((name) => built(name)), llms));
  const { signup, cli }= JSON.parse(source('.well-known/tangle-agent.json'));
  problems.push(...signupProblems(signup, setup));
  for (const command of [cli.install, cli.discover, cli.public_research, cli.sandbox_access, cli.sandbox_estimate, cli.personal_credit, cli.sandbox_paid_test?.command]) {
    if (!setup.includes(command) || !llms.includes(command)) problems.push('The manifest and both agent guides must agree on ' + command);
  }
  const topics = JSON.parse(readFileSync('src/data/cli-help.json', 'utf8')).help;
  if (!topics?.['sandbox try']?.includes('--run') || !topics.usage?.includes('--balance')
      || cli.sandbox_paid_test?.requires_owner_approval !== true) {
    problems.push('Use released help for the personal credit check and approved Sandbox test.');
  }
  const help = built('cli.txt');
  for (const verb of ['explore', 'signup']) {
    if (!help.split('\n').some(line => line.trimStart().startsWith(verb + ' '))) problems.push('The published CLI help must include ' + verb);
  }
  problems.push(...headerProblems(source('_headers')));
  const agentPage = join(DIST, 'agent/index.html');
  problems.push(...promptProblems({
    '/llms.txt': llms,
    'public/agent-setup.md': setup,
    '/agent/': existsSync(agentPage) ? decodeHtml(readFileSync(agentPage, 'utf8')) : '',
  }));

  // public/agent-setup.md is a static file, so its closing block is checked against the one src/data/start-now.mjs builds.
  if (!setup.endsWith(`\n${startNowMarkdown('agent-setup-md')}`)) problems.push('public/agent-setup.md does not end with startNowMarkdown(\'agent-setup-md\') from src/data/start-now.mjs');
  problems.push(...offerProblems(readFileSync(join(DIST, 'pricing/index.html'), 'utf8')));
  problems.push(...typedSizeProblems(readFileSync('src/data/llms.md', 'utf8')));
  problems.push(...await sdkLimitProblems());
  const htmlFiles = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (name.endsWith('.html')) htmlFiles.push(path);
    }
  };
  walk(DIST);
  let jsonLdPages = 0;
  for (const path of htmlFiles) {
    const html = readFileSync(path, 'utf8');
    if (!html.includes('site-header')) continue;
    jsonLdPages += 1;
    for (const problem of jsonLdProblems(html)) problems.push(`${path.slice(DIST.length)}: ${problem}`);
  }
  if (!jsonLdPages) problems.push('the build has no page with JSON-LD to check');

  const links = await linkProblems(Object.fromEntries(FILES.map((f) => [f.path, extractUrls(text(f.path))])));
  problems.push(...links.problems);
  for (const w of links.warnings) console.log(`warning: ${w}`);
  if (problems.length) return fail(problems);
  console.log(`check:llms ok: ${FILES.length} files, ${links.checked} links resolve, llms-full.txt matches its sources, llms.txt follows the catalog's ${catalog.pillars.length} parts, ${catalog.products.length} products and ${catalog.open_source.length} open-source repos`);
}

async function liveMode() {
  const problems = [];
  for (const file of FILES) {
    const response = await fetch(`${ORIGIN}${file.path}`, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(20000) }).catch((error) => ({ status: 0, error }));
    const type = response.headers?.get('content-type') ?? '';
    const body = response.status === 200 ? await response.text() : '';
    console.log(`${response.status} ${type} ${ORIGIN}${file.path} ${body.length} bytes`);
    if (response.status !== 200) problems.push(`${file.path} answers ${response.status}`);
    else if (!type.startsWith(file.type)) problems.push(`${file.path} is served as ${type}, not ${file.type}`);
    if (body && existsSync(join(DIST, file.path)) && body !== readFileSync(join(DIST, file.path), 'utf8')) problems.push(`the served ${file.path} differs from this checkout's build`);
  }
  if (problems.length) return fail(problems);
  console.log('check:llms live ok');
}

function fail(problems) {
  console.error(`check:llms failed:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  if (process.argv[2] === 'live') await liveMode();
  else await distMode();
}
