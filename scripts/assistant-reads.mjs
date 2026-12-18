#!/usr/bin/env node
/**
 * How often AI assistants read our pages for their users, and what the pages' tagged "Start now" step brings back.
 *
 *   node scripts/assistant-reads.mjs fetches [--end ISO] [--days 7,30] [--ua <substring>] [--json PATH]
 *       Successful (200/304) fetches by assistants acting for a user, per page and per assistant, with distinct client IPs.
 *       --ua counts one user-agent substring instead (the calibration probe: curl a page N times with a nonce UA,
 *       wait a few minutes, and expect exactly N).
 *   node scripts/assistant-reads.mjs weekly [--end ISO] [--days 7] [--json PATH]
 *       Per page, the funnel of its "Start now" block (src/data/start-now.mjs): assistant reads of the page, fetches of
 *       the setup link tagged with the page (an agent ran the step), and new accounts whose agent signed up as
 *       `assistant-<tag>` (`tangle-ops funnel --json`, its "assistant <tag>" rows).
 *
 * Reads Cloudflare's GraphQL analytics (httpRequestsAdaptiveGroups) for the tangle.tools zone, read-only, about 30 days
 * kept. Needs CLOUDFLARE_API_TOKEN and CLOUDFLARE_TANGLE_ZONE_ID (the team runs it under dotenvx with the operator env);
 * the sign-up column needs `tangle-ops` and prints '?' without it.
 */
import { execFileSync } from 'node:child_process';
import { readdirSync, writeFileSync } from 'node:fs';
import { startNowTag } from '../src/data/start-now.mjs';

const ZONE = process.env.CLOUDFLARE_TANGLE_ZONE_ID;
const DAY = 86_400_000;

/**
 * Assistants that fetch a page because a person asked them something (not crawlers that build an index).
 * `verified`: count only requests Cloudflare verified as that assistant (verifiedBotCategory "AI Assistant"). Scanners
 * borrow these user agents to probe /.env and the like (2026-12: most Perplexity-User and Claude-User 404s were that).
 * Claude Code fetches from the user's own machine, so Cloudflare cannot verify it; its distinct IPs are the honest count.
 */
export const AGENTS = [
  ['Claude (claude.ai)', /Claude-User\/1/, true],
  ['Claude Code', /Claude-User \(claude-code/, false],
  ['ChatGPT-User', /ChatGPT-User/, true],
  ['Perplexity-User', /Perplexity-User/, true],
  ['MistralAI-User', /MistralAI-User/, true],
  ['DuckAssistBot', /DuckAssistBot/, true],
  ['Meta-ExternalFetcher', /meta-externalfetcher/i, true],
  ['ExaUser', /ExaUser/, false],
  ['Google-Agent', /Google-Agent|Gemini-Deep-Research/, false],
];
const UA_LIKE = ['Claude-User', 'ChatGPT-User', 'Perplexity-User', 'MistralAI-User', 'DuckAssistBot', 'eta-ExternalFetcher', 'ExaUser', 'Google-Agent', 'Gemini-Deep-Research'];

/** The pages the "Start now" block closes, plus sandbox.tangle.tools' two agent entry points. Guides: one .md route each. */
const guideSlugs = readdirSync(new URL('../src/pages/guides/', import.meta.url))
  .filter((f) => f.endsWith('.md.ts'))
  .map((f) => f.slice(0, -'.md.ts'.length))
  .sort();
export const PAGES = [
  'tangle.tools/', 'tangle.tools/pricing', 'tangle.tools/benchmarks', 'tangle.tools/agent', 'tangle.tools/llms.txt', 'tangle.tools/llms-full.txt',
  'tangle.tools/agent-setup.md', 'tangle.tools/compare', 'tangle.tools/compare.md', 'tangle.tools/guides',
  ...guideSlugs.flatMap((s) => [`tangle.tools/guides/${s}`, `tangle.tools/guides/${s}.md`]),
  'sandbox.tangle.tools/llms.txt', 'sandbox.tangle.tools/agent-setup.md',
];

/** One page key per request: www folds into the apex and a trailing slash is dropped. */
export function pageKey(host, path) {
  const h = host === 'www.tangle.tools' ? 'tangle.tools' : host;
  const p = path.length > 1 ? path.replace(/\/+$/, '') : path;
  return `${h}${p || '/'}`;
}

/** The assistant a request counts for, or null: an unverified request with a verified assistant's user agent is a borrower. */
export function agentOf(ua, verifiedCategory) {
  const hit = AGENTS.find(([, re]) => re.test(ua));
  if (!hit) return null;
  return hit[2] && !verifiedCategory ? null : hit[0];
}

/** The tag a tangle.tools page's Start now block carries, from the same function the page uses. */
export const tagOf = (page) => startNowTag(page.replace(/^tangle\.tools/, ''));

async function gql(query, variables) {
  const token = process.env.CLOUDFLARE_API_TOKEN;
  if (!token || !ZONE) throw new Error('CLOUDFLARE_API_TOKEN and CLOUDFLARE_TANGLE_ZONE_ID must be set');
  for (let attempt = 0; ; attempt++) {
    const res = await fetch('https://api.cloudflare.com/client/v4/graphql', {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ query, variables }),
    });
    const body = await res.json().catch(() => ({}));
    if (res.ok && !body.errors) return body.data;
    if (attempt >= 3) throw new Error(`Cloudflare GraphQL ${res.status}: ${JSON.stringify(body.errors ?? body).slice(0, 400)}`);
    await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
  }
}

/** Rows of one dataset for every UTC day in the window, a day per query so no query hits the row limit. */
async function daily(end, days, filter, dims) {
  const query = `query($z:String!,$f:ZoneHttpRequestsAdaptiveGroupsFilter_InputObject!){viewer{zones(filter:{zoneTag:$z}){
    httpRequestsAdaptiveGroups(limit:10000,filter:$f){count avg{sampleInterval} dimensions{${dims}}}}}}`;
  const out = [];
  for (let d = 0; d < days; d++) {
    const b = new Date(end.getTime() - d * DAY), a = new Date(b.getTime() - DAY);
    const data = await gql(query, { z: ZONE, f: { datetime_geq: a.toISOString(), datetime_lt: b.toISOString(), ...filter } });
    const rows = data.viewer.zones[0].httpRequestsAdaptiveGroups;
    if (rows.length >= 10000) throw new Error(`day ${a.toISOString()} hit the 10000-row limit; narrow the filter`);
    for (const r of rows) out.push({ ...r, day: d });
  }
  return out;
}

const HOSTS = ['tangle.tools', 'www.tangle.tools', 'sandbox.tangle.tools'];
const PATHS = ['/', '/benchmarks', '/benchmarks/', '/pricing', '/pricing/', '/agent', '/agent/', '/llms.txt', '/llms-full.txt', '/agent-setup.md', '/compare', '/compare/', '/compare.md', '/guides', '/guides/'];

async function fetches({ end, windows, ua }) {
  const longest = Math.max(...windows);
  const uaFilter = ua ? { userAgent_like: `%${ua}%` } : { OR: UA_LIKE.map((u) => ({ userAgent_like: `%${u}%` })) };
  const rows = await daily(end, longest, {
    clientRequestHTTPHost_in: HOSTS,
    edgeResponseStatus_in: [200, 304],
    AND: [uaFilter, { OR: [{ clientRequestPath_in: PATHS }, { clientRequestPath_like: '/guides/%' }] }],
  }, 'clientRequestHTTPHost clientRequestPath userAgent clientIP verifiedBotCategory');
  const table = {}; let maxSample = 0; const unverified = new Map();
  for (const r of rows) {
    const { clientRequestHTTPHost: host, clientRequestPath: path, userAgent, clientIP, verifiedBotCategory } = r.dimensions;
    const page = pageKey(host, path);
    if (!PAGES.includes(page)) continue;
    const agent = ua ? ua : agentOf(userAgent, verifiedBotCategory);
    if (!agent) { unverified.set(userAgent, (unverified.get(userAgent) ?? 0) + r.count); continue; }
    maxSample = Math.max(maxSample, r.avg.sampleInterval);
    for (const w of windows) {
      if (r.day >= w) continue;
      const cell = ((table[w] ??= {})[page] ??= {})[agent] ??= { fetches: 0, sampled: 0, ips: new Set() };
      cell.fetches += r.count; cell.sampled += r.count / r.avg.sampleInterval; cell.ips.add(clientIP);
    }
  }
  const agents = ua ? [ua] : AGENTS.map(([n]) => n);
  const result = { end: end.toISOString(), windows, maxSampleInterval: maxSample, agents, unverifiedBorrowers: Object.fromEntries(unverified), pages: {} };
  for (const page of PAGES) {
    result.pages[page] = {};
    for (const w of windows) {
      result.pages[page][w] = {};
      for (const a of agents) {
        const c = table[w]?.[page]?.[a];
        if (c) result.pages[page][w][a] = { fetches: c.fetches, sampledRows: Math.round(c.sampled), ips: c.ips.size };
      }
    }
  }
  return result;
}

/** "est (ips)", or "est/rows (ips)" when Cloudflare sampled: rows is what it stored, est its scaled-up estimate. */
const cellText = (c) => `${c.fetches}${c.sampledRows !== c.fetches ? `/${c.sampledRows}` : ''} (${c.ips})`;

function printFetches(r) {
  const short = { 'Claude (claude.ai)': 'claude.ai', 'Claude Code': 'ClaudeCode', 'ChatGPT-User': 'ChatGPT', 'Perplexity-User': 'Perplexity' };
  const shown = r.agents.filter((a) => r.windows.some((w) => PAGES.some((p) => r.pages[p][w][a])));
  for (const w of r.windows) {
    console.log(`\n${w} days to ${r.end}: fetches (distinct client IPs), 200/304, verified assistants only; est/stored rows where Cloudflare sampled, max sample interval ${r.maxSampleInterval || 1}`);
    console.log(['page'.padEnd(58), ...shown.map((a) => (short[a] ?? a).padStart(14)), 'total'.padStart(8)].join(''));
    const totals = Object.fromEntries(shown.map((a) => [a, 0]));
    for (const page of PAGES) {
      const cells = r.pages[page][w];
      const sum = shown.reduce((s, a) => s + (cells[a]?.fetches ?? 0), 0);
      shown.forEach((a) => (totals[a] += cells[a]?.fetches ?? 0));
      console.log([page.padEnd(58), ...shown.map((a) => (cells[a] ? cellText(cells[a]) : '·').padStart(14)), String(sum).padStart(8)].join(''));
    }
    console.log(['all pages'.padEnd(58), ...shown.map((a) => String(totals[a]).padStart(14)), String(Object.values(totals).reduce((s, n) => s + n, 0)).padStart(8)].join(''));
  }
}

/** Our own checks fetch every link in llms.txt and agent-setup.md, tagged ones included; they are not an agent's step. */
const OWN_CHECKS = /tangle-|Tangle-GTM/;

/** Fetches of the tagged setup link (utm_source=assistant), per utm_medium: an agent ran a page's Start now step. */
async function taggedFetches(end, days) {
  const rows = await daily(end, days, {
    clientRequestHTTPHost_in: [...HOSTS, 'id.tangle.tools'],
    clientRequestQuery_like: '%utm_source=assistant%',
  }, 'clientRequestHTTPHost clientRequestPath clientRequestQuery clientIP userAgent');
  const by = {};
  for (const r of rows) {
    if (OWN_CHECKS.test(r.dimensions.userAgent)) continue;
    const q = new URLSearchParams(r.dimensions.clientRequestQuery.replace(/^\?/, ''));
    if (q.get('utm_source') !== 'assistant') continue;
    const cell = (by[q.get('utm_medium') || '(none)'] ??= { requests: 0, ips: new Set() });
    cell.requests += r.count; cell.ips.add(r.dimensions.clientIP);
  }
  return Object.fromEntries(Object.entries(by).map(([t, c]) => [t, { requests: c.requests, ips: c.ips.size }]));
}

/** New outside accounts per tag, from the funnel's "assistant <tag>" rows (accounts created in the window). */
export function signupsFromFunnel(funnel) {
  const byTag = {};
  let total = null;
  for (const row of funnel.rows ?? []) {
    if (row.row === 'assistant (all)') total = row.signups;
    else if (row.row.startsWith('assistant ')) byTag[row.row.slice('assistant '.length)] = row.signups;
  }
  return { total, byTag };
}

function taggedSignups(end, days) {
  const from = new Date(end.getTime() - days * DAY).toISOString(), to = end.toISOString();
  try {
    const raw = execFileSync('tangle-ops', ['funnel', '--from', from, '--to', to, '--json'], { encoding: 'utf8', maxBuffer: 64 << 20, timeout: 600_000 });
    const read = signupsFromFunnel(JSON.parse(raw));
    return read.total === null ? { error: 'tangle-ops funnel has no "assistant (all)" row; update tangle-ops' } : read;
  } catch (e) {
    return { error: `tangle-ops funnel failed: ${String(e.stderr || e.message).trim().split('\n').pop().slice(0, 200)}` };
  }
}

async function weekly({ end, days }) {
  const [reads, setup] = [await fetches({ end, windows: [days] }), await taggedFetches(end, days)];
  const signups = taggedSignups(end, days);
  const pages = PAGES.filter((p) => p.startsWith('tangle.tools')).map((page) => {
    const tag = tagOf(page);
    const cells = Object.values(reads.pages[page][days]);
    return {
      page, tag,
      reads: cells.reduce((n, c) => n + c.fetches, 0),
      setupFetches: setup[tag]?.requests ?? 0, setupIps: setup[tag]?.ips ?? 0,
      signups: signups.error ? null : signups.byTag[tag] ?? 0,
    };
  });
  const known = new Set(pages.map((p) => p.tag));
  const otherTags = Object.keys(setup).filter((t) => !known.has(t));  // rival compare pages and anything unexpected
  return { end: end.toISOString(), days, pages, otherTags: Object.fromEntries(otherTags.map((t) => [t, setup[t]])), signups };
}

function printWeekly(r) {
  console.log(`Start now funnel, ${r.days} days to ${r.end}`);
  console.log('reads: verified assistant fetches of the page · setup: fetches of its tagged setup link (distinct IPs) · sign-ups: new accounts whose agent signed up as assistant-<tag>');
  if (r.signups.error) console.log(`sign-ups unmeasured: ${r.signups.error}`);
  console.log(['page'.padEnd(58), 'reads'.padStart(7), 'setup'.padStart(10), 'sign-ups'.padStart(10)].join(''));
  for (const p of r.pages) {
    console.log([p.page.padEnd(58), String(p.reads).padStart(7), `${p.setupFetches} (${p.setupIps})`.padStart(10), String(p.signups ?? '?').padStart(10)].join(''));
  }
  for (const [t, c] of Object.entries(r.otherTags)) console.log([`(tag ${t})`.padEnd(58), ''.padStart(7), `${c.requests} (${c.ips})`.padStart(10), String(r.signups.byTag?.[t] ?? (r.signups.error ? '?' : 0)).padStart(10)].join(''));
  const sum = (k) => r.pages.reduce((n, p) => n + (p[k] ?? 0), 0);
  console.log(['all pages'.padEnd(58), String(sum('reads')).padStart(7), String(sum('setupFetches') + Object.values(r.otherTags).reduce((n, c) => n + c.requests, 0)).padStart(10), String(r.signups.error ? '?' : r.signups.total).padStart(10)].join(''));
}

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const mode = process.argv[2];
  const end = arg('end') ? new Date(arg('end')) : new Date();
  const json = arg('json');
  if (mode === 'fetches') {
    const r = await fetches({ end, windows: arg('days', '7,30').split(',').map(Number), ua: arg('ua') });
    printFetches(r);
    if (json) writeFileSync(json, JSON.stringify(r, null, 2));
  } else if (mode === 'weekly') {
    const r = await weekly({ end, days: Number(arg('days', '7')) });
    printWeekly(r);
    if (json) writeFileSync(json, JSON.stringify(r, null, 2));
  } else {
    console.error('usage: assistant-reads.mjs fetches|weekly [--end ISO] [--days N[,M]] [--ua SUBSTRING] [--json PATH]');
    process.exit(2);
  }
}
