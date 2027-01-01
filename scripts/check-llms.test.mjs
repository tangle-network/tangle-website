import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { byteConstants, catalogProblems, extractUrls, headerProblems, llmsFormatProblems, promptProblems, signupProblems, sitemapProblems, typedSizeProblems } from './check-llms.mjs';
import { ANSWER_PAGES } from '../src/data/answer-pages.mjs';
import { AGENT_PROMPT } from '../src/data/agent-prompt.mjs';
import { demote, factLines, renderLlms } from '../src/data/llms-full.mjs';
import { DISAMBIGUATION, DISCO_SUMMARY } from '../src/data/organization.mjs';
import { recordDates, timing } from '../src/data/benchmarks/timing.mjs';
import { e2bBill, e2bMarkdown } from '../src/data/e2b-bill.mjs';
import { limitsLine } from '../src/data/plan-limits.mjs';

const rates = { cpuCoreHourUsd: 0.01, memoryGBHourUsd: 0.007, diskGBHourUsd: 0.0007, minChargeHourUsd: 0.04, firstTopupMinUsd: 5 };
const router = { models: 2, providers: 3, url: 'https://router.tangle.tools/models' };
const limits = [
  { id: 'free', name: 'Pay as you go', cpuCores: 2, memoryGB: 2, diskGB: 50, maxAgentRunSeconds: 172800, concurrent: 100 },
  { id: 'pro', name: 'Pro', cpuCores: 8, memoryGB: 16, diskGB: 256, maxAgentRunSeconds: 172800, concurrent: -1 },
  { id: 'enterprise', name: 'Team', cpuCores: 12, memoryGB: 32, diskGB: 512, maxAgentRunSeconds: 172800, concurrent: -1 },
];
const llms = renderLlms({ root: '.', rates, limits, router });

test('benchmark dates stay in UTC and collapse a single day', () => {
  const day = { from: '2026-01-10T00:02:00Z', to: '2026-01-10T23:58:00Z' };
  assert.equal(recordDates(day), '10 Jan 2026');
  assert.equal(recordDates(day, 'iso'), '2026-01-10');
});

test('benchmark copy distinguishes the maximum from p95 at the nearest-rank boundary', () => {
  assert.match(timing({ n: 5, p50: 110, p95: null, max: 270 }), /maximum of 270ms across 5 runs/);
  assert.match(timing({ n: 19, p50: 110, p95: null, max: 270 }), /maximum of 270ms across 19 runs/);
  assert.match(timing({ n: 20, p50: 110, p95: 230, max: 270 }), /p95 of 230ms across 20 runs/);
  assert.throws(() => timing({ n: 4, p50: 110, p95: null }), /Incomplete benchmark/);
  assert.throws(() => timing({ p50: 110, p95: 230 }), /Incomplete benchmark/);
});

test('the speed summary follows the benchmark records, independently of the pass-rate window', () => {
  const benchmarks = JSON.parse(readFileSync('src/data/benchmarks/sandbox.json', 'utf8'));
  benchmarks.window.first = '2026-01-10T06:00:00Z';
  benchmarks.window.to = '2026-01-11T04:00:00Z';
  benchmarks.headline[1] = { label: 'First command', n: 7, p50: 110, max: 380 };
  const summary = factLines({ rates, limits, benchmarks }).find(line => line.includes('/benchmarks/'));
  assert.match(summary, /2026-01-10 to 2026-01-11/);
  assert.match(summary, /First command had a median of 110ms and a maximum of 380ms across 7 runs/);
});

test('the rendered llms.txt has the llmstxt.org shape and states the plans and rates', () => {
  assert.deepEqual(llmsFormatProblems(llms), []);
  assert.ok(!llms.includes('{{FACTS}}'));
  assert.ok(!llms.includes('{{FIRST_TOPUP}}'));
  assert.match(llms, /refused until you add prepaid credit, from \$5\./);
  assert.match(llms, /Pro \$29\.99 a month/);
  assert.match(llms, /On Pay as you go, you can run 100 sandboxes at once\. A coding-agent run stops when it finishes or at your dollar cap, with a platform ceiling of 48 hours on every plan\. One API key pays for the sandbox and its model calls\./);
  const unlimited = limitsLine(limits.map((l) => ({ ...l, maxAgentRunSeconds: null })));
  assert.match(unlimited, /A coding-agent run stops after 1 hour unless you set ttlMs longer, and there is no upper limit\. It also stops when it finishes, at your dollar cap or when your balance runs out\./);
  assert.match(llms, /\$0\.01 per vCPU-hour/);
  assert.match(llms, /never below \$0\.04 an hour/);
  assert.match(llms, /A 2 vCPU, 4 GiB memory, 20 GiB disk machine is \$0\.0620 an hour on shared cores\. The minimum charge is \$0\.04 an hour\./);
  assert.ok(llms.includes(DISAMBIGUATION));
  assert.ok(llms.includes(DISCO_SUMMARY));
  assert.match(llms, /lists 2 models from 3 providers/);
  assert.ok(!llms.includes('{{DISAMBIGUATION}}'));
  assert.ok(!llms.includes('{{ROUTER_CATALOG}}'));
  assert.ok(!llms.includes('{{DISCO_SUMMARY}}'));
  const disco = JSON.parse(readFileSync('public/.well-known/tangle-products.json', 'utf8')).products.find((product) => product.id === 'disco-agent');
  assert.ok(disco.does.startsWith(DISCO_SUMMARY));
  assert.ok(readFileSync('public/ai.txt', 'utf8').includes(DISAMBIGUATION));
});

test('the printed component rates multiply out to the printed machine price', () => {
  // Disk at $0.08 per GiB for a 730-hour month. At four decimal places these print $0.0104, $0.0071 and $0.0001, which make $0.0512.
  const card = { cpuCoreHourUsd: 0.010445613415710504, memoryGBHourUsd: 0.007050789055604591, diskGBHourUsd: 0.08 / 730, minChargeHourUsd: 0.04, firstTopupMinUsd: 5 };
  const text = renderLlms({ root: '.', rates: card, limits, router });
  const [, cpu, memory, disk] = /Sandbox rates: \$([\d.]+) per vCPU-hour, \$([\d.]+) per GB-hour of memory and \$([\d.]+) per GB-hour of disk/.exec(text).map(Number);
  const [, machine] = /2 vCPU, 4 GiB memory, 20 GiB disk machine is \$([\d.]+) an hour/.exec(text);
  assert.equal(machine, '0.0513');
  assert.equal((2 * cpu + 4 * memory + 20 * disk).toFixed(4), machine);
});

test('llms.txt names every comparison and answer page, and a sitemap page it leaves out fails', () => {
  const compare = JSON.parse(readFileSync('src/data/compare.json', 'utf8'));
  const page = (path) => `<url><loc>https://tangle.tools${path}</loc></url>`;
  const paths = ['/compare/', '/compare/mcp/', '/answers/', ...compare.rivals.map((r) => `/compare/${r.slug}/`), ...ANSWER_PAGES.map((p) => `/answers/${p.slug}/`)];
  const sitemap = `<urlset>${[...paths, '/pricing/'].map(page).join('')}</urlset>`;
  assert.deepEqual(sitemapProblems([sitemap], llms), []);
  assert.deepEqual(sitemapProblems([sitemap.replace('</urlset>', `${page('/compare/newco/')}</urlset>`)], llms), ['llms.txt does not name https://tangle.tools/compare/newco/, which the sitemap lists']);
  assert.equal(sitemapProblems(['<urlset></urlset>'], llms).length, 1);
});

test('a summary that is not a blockquote, or a missing Optional section, fails', () => {
  assert.ok(llmsFormatProblems('# Tangle\n\nPlain summary\n\n## Docs\n\n- [Docs](https://docs.tangle.tools/)\n').some((p) => p.includes('blockquote')));
  assert.ok(llmsFormatProblems('# Tangle\n\n> Summary\n\n## Docs\n\n- [Docs](https://docs.tangle.tools/)\n').some((p) => p.includes('Optional')));
  assert.ok(llmsFormatProblems('# Tangle\n\n> Summary\n\n## Optional\n\n- [Docs](docs.tangle.tools)\n').length > 0);
});

test('URLs lose trailing punctuation, quotes and placeholders; POST endpoints are skipped', () => {
  const urls = extractUrls("See https://tangle.tools/llms.txt. const p = 'https://id.tangle.tools'\n\"start\": \"POST https://id.tangle.tools/cross-site/device/start\"\n[x](https://a.tangle.tools/b): ${base}/v1 https://x.example.com/${id}");
  assert.deepEqual(urls, ['https://tangle.tools/llms.txt', 'https://id.tangle.tools', 'https://a.tangle.tools/b']);
});

test('the rendered llms.txt and agent-setup.md agree with the catalog: four parts in order, demoted apps outside them', () => {
  const catalog = JSON.parse(readFileSync('public/.well-known/tangle-products.json', 'utf8'));
  assert.deepEqual(catalogProblems(catalog, llms, readFileSync('public/agent-setup.md', 'utf8')), []);
  assert.deepEqual(catalog.pillars.map((p) => p.name), ['Sandboxes', 'Inference', 'Integrations', 'Products']);
  for (const repo of catalog.open_source) assert.ok(llms.includes(`(${repo.repo})`), repo.repo);
});

test('a pillar out of order, a demoted app inside a pillar, a missing repo or an unknown setup skill fails', () => {
  const catalog = {
    pillars: [{ id: 'sandboxes', name: 'Sandboxes', products: ['sandbox'] }, { id: 'inference', name: 'Inference', products: ['router'] }],
    products: [
      { id: 'sandbox', name: 'Sandbox', priority: 'primary', pillar: 'sandboxes', url: 'https://sandbox.tangle.tools/', agent_setup: 'https://sandbox.tangle.tools/agent-setup.md' },
      { id: 'router', name: 'Router', priority: 'primary', pillar: 'inference', url: 'https://router.tangle.tools/' },
      { id: 'browser', name: 'Browser Agent', priority: 'other', url: 'https://github.com/tangle-network/browser-agent-driver' },
    ],
    open_source: [{ name: 'agent-app', repo: 'https://github.com/tangle-network/agent-app' }],
  };
  const page = (sandboxes, inference, optional = '- [Browser Agent](https://github.com/tangle-network/browser-agent-driver)') => [
    '# T', '', '> s', '', '## Start here', '', '- [Setup](https://tangle.tools/agent-setup.md)', '',
    ...sandboxes, '', ...inference, '', '## Open source', '', '- [agent-app](https://github.com/tangle-network/agent-app): x', '', '## Optional', '', optional, '',
  ].join('\n');
  const sandboxes = ['## Sandboxes', '', '- [Sandbox](https://sandbox.tangle.tools/): setup https://sandbox.tangle.tools/agent-setup.md'];
  const inference = ['## Inference', '', '- [Router](https://router.tangle.tools/)'];
  const setup = 'https://sandbox.tangle.tools/agent-setup.md';
  assert.deepEqual(catalogProblems(catalog, page(sandboxes, inference), setup), []);
  assert.ok(catalogProblems(catalog, page(inference, sandboxes), setup).some((p) => p.includes('catalog\'s pillars')));
  assert.ok(catalogProblems(catalog, page(sandboxes, [...inference, '- [Browser Agent](https://github.com/tangle-network/browser-agent-driver)'], ''), setup).some((p) => p.includes('priority "other"')));
  assert.ok(catalogProblems(catalog, page(sandboxes, inference, ''), setup).some((p) => p.includes('Browser Agent')));
  assert.ok(catalogProblems(catalog, page(sandboxes, inference).replace('- [agent-app]', '- [x]').replace('(https://github.com/tangle-network/agent-app)', '(https://github.com/x)'), setup).some((p) => p.includes('Open source')));
  assert.ok(catalogProblems(catalog, page(sandboxes, inference), '').some((p) => p.includes('agent-setup.md does not name')));
  assert.equal(catalogProblems(catalog, page(sandboxes, inference), `${setup} https://gone.tangle.tools/agent-setup.md`).length, 1);
});

test('a copy of the prompt that differs by one word fails', () => {
  assert.deepEqual(promptProblems({ ok: `x ${AGENT_PROMPT} y` }), []);
  assert.equal(promptProblems({ stale: AGENT_PROMPT.replace('Tangle', 'Tangl') }).length, 1);
});

test('the trial only requests Sandbox through the verified client', () => {
  const setup = readFileSync('public/agent-setup.md', 'utf8');
  const { signup } = JSON.parse(readFileSync('public/.well-known/tangle-agent.json', 'utf8'));
  assert.deepEqual(signupProblems(signup, setup), []);
  assert.ok(signupProblems(signup, setup.replaceAll('--products sandbox ', '')).length);
  assert.ok(signupProblems(signup, setup.replaceAll('tangle signup sandbox ', 'tangle signup router ')).length);
  assert.ok(signupProblems(signup, setup.replace(signup.client.sha256, '0'.repeat(64))).length);
  assert.ok(signupProblems(signup, setup + '/cross-site/device/poll').length);
});

test('public/_headers serves the text files with their content types', () => {
  assert.deepEqual(headerProblems(readFileSync('public/_headers', 'utf8')), []);
  assert.equal(headerProblems('/llms.txt\n  Content-Type: text/plain; charset=utf-8\n').length, 2);
});

test('demote nests headings one level and leaves code fences alone', () => {
  assert.equal(demote('# A\n## B\n```\n# comment\n```'), '## A\n### B\n```\n# comment\n```');
});

test('llms.txt prints the upload limits from sandbox-limits.mjs, and the template types no size', () => {
  assert.match(llms, /one file up to 2 GiB through box\.fs\.upload, chunked \(1 MiB parts\) and resumable; single-request writes up to 5 MiB/);
  assert.doesNotMatch(llms, /64 MiB/);
  assert.deepEqual(typedSizeProblems(readFileSync('src/data/llms.md', 'utf8')), []);
  assert.equal(typedSizeProblems('one chunked upload is up to 64 MiB').length, 1);
});

test('byte constants resolve through products, other constants and bundler suffixes', () => {
  const lookup = byteConstants(['const MEBIBYTE$1 = 1024 * 1024;\nconst FILE_UPLOAD_SESSION_MAX_BYTES = 2 * 1024 * MEBIBYTE$1;', 'const FILE_DECODED_WRITE_MAX_BYTES = 5 * MEBIBYTE;']);
  assert.equal(lookup('FILE_UPLOAD_SESSION_MAX_BYTES'), 2 * 1024 ** 3);
  assert.equal(lookup('FILE_DECODED_WRITE_MAX_BYTES'), 5 * 1024 ** 2);
  assert.equal(lookup('MISSING'), undefined);
});

test('each page closes with one Start now link tagged by its path, addressed to the person, and llms.txt keeps "## Optional" last', async () => {
  const { startNowTag, setupLink, startNowMarkdown, START_NOW_LINK_TEXT } = await import('../src/data/start-now.mjs');
  assert.equal(startNowTag('/'), 'home');
  assert.equal(startNowTag('/guides/sandbox-per-customer-billing.md'), 'guides-sandbox-per-customer-billing-md');
  assert.equal(startNowTag('/llms.txt'), 'llms-txt');
  assert.equal(startNowTag('/compare/e2b/'), 'compare-e2b');
  assert.equal(setupLink('pricing'), 'https://tangle.tools/agent-setup.md?utm_source=assistant&utm_medium=pricing');
  assert.throws(() => setupLink('x'.repeat(55)));
  const block = startNowMarkdown('compare-md');
  assert.ok(block.startsWith('## Start now\n'));
  assert.ok(block.includes(`[${START_NOW_LINK_TEXT}](${setupLink('compare-md')})`));
  // The tag is only in the URL, and no sentence speaks to an assistant.
  const visible = block.replace(setupLink('compare-md'), '');
  assert.equal(visible.includes('compare-md'), false);
  assert.doesNotMatch(visible, /\b(assistant|follow it exactly|Set me up)\b/i);
  assert.ok(llms.trimEnd().endsWith(startNowMarkdown('llms-txt', { heading: false }).trimEnd()));
  assert.equal(llms.match(/Start now/g).length, 1);
});

test('the weekly read counts a tag only on verified assistants and Platform rows for that tag', async () => {
  const { agentOf, signupsFromFunnel } = await import('./assistant-reads.mjs');
  assert.equal(agentOf('Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot', 'AI Assistant'), 'ChatGPT-User');
  assert.equal(agentOf('Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot', ''), null);
  assert.equal(agentOf('Claude-User (claude-code/2.1.346; +https://support.anthropic.com/)', ''), 'Claude Code');
  const rows = [{ row: 'all', signups: 9 }, { row: 'assistant (all)', signups: 2 }, { row: 'assistant pricing', signups: 2 }, { row: 'utm:assistant', signups: 1 }];
  assert.deepEqual(signupsFromFunnel({ rows }), { total: 2, byTag: { pricing: 2 } });
});

test('the E2B example in Markdown and llms.txt keeps both bills, disk sizes and what the first top-up covers together', () => {
  const bill = e2bBill(rates, rates.firstTopupMinUsd);
  assert.equal(bill.price, '$6.20');
  assert.equal(bill.hobby, '$16.56');
  // E2B's own rate is per vCPU and per GiB; the machine's totals must not read as E2B's rate.
  assert.equal(bill.e2bMath, "E2B's published rates (e2b.dev/pricing) are $0.000014 per vCPU and $0.0000045 per GiB of memory each second. For 2 vCPU and 4 GiB, that is $0.000028 for CPU and $0.000018 for memory each second, or $16.56 for 100 hours.");
  for (const text of [llms, e2bMarkdown(bill).join('\n')]) {
    assert.ok(text.includes(bill.lead));
    assert.ok(text.includes(bill.credits));
    assert.ok(text.includes('10 GiB'));
    assert.ok(text.includes('20 GiB'));
    assert.ok(text.includes(bill.diskNote));
    assert.ok(text.includes(bill.terms));
    assert.ok(!text.includes('{{E2B_BILL}}'));
  }
  const minimum = e2bBill({ ...rates, minChargeHourUsd: 0.10 }, rates.firstTopupMinUsd);
  assert.equal(minimum.price, '$10.00');
  assert.equal(minimum.credits, 'Your first $5 covers 50 of these hours.');
  assert.equal(bill.credits, 'Your first $5 covers 80 of these hours.');
  for (const text of [bill.summary, minimum.summary]) assert.doesNotMatch(text, /free credit|falls short|one-time|\$100 credit/);
});
