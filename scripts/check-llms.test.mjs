import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { byteConstants, catalogProblems, extractUrls, headerProblems, llmsFormatProblems, promptProblems, typedSizeProblems } from './check-llms.mjs';
import { AGENT_PROMPT } from '../src/data/agent-prompt.mjs';
import { demote, renderLlms } from '../src/data/llms-full.mjs';

const rates = { cpuCoreHourUsd: 0.01, memoryGBHourUsd: 0.007, diskGBHourUsd: 0.0007, minChargeHourUsd: 0.04 };
const llms = renderLlms({ root: '.', rates });

test('the rendered llms.txt has the llmstxt.org shape and states the plans and rates', () => {
  assert.deepEqual(llmsFormatProblems(llms), []);
  assert.ok(!llms.includes('{{FACTS}}'));
  assert.match(llms, /Pro \$29\.99 a month/);
  assert.match(llms, /\$0\.0100 per vCPU-hour/);
  assert.match(llms, /never below \$0\.04 an hour/);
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

test('a catalog product missing from llms.txt, or an unknown setup skill, fails', () => {
  const catalog = { products: [{ name: 'Sandbox', url: 'https://sandbox.tangle.tools/', agent_setup: 'https://sandbox.tangle.tools/agent-setup.md' }] };
  assert.deepEqual(catalogProblems(catalog, 'https://sandbox.tangle.tools/ https://sandbox.tangle.tools/agent-setup.md', 'https://sandbox.tangle.tools/agent-setup.md'), []);
  assert.equal(catalogProblems(catalog, 'https://sandbox.tangle.tools/', '').length, 1);
  assert.equal(catalogProblems(catalog, 'https://sandbox.tangle.tools/ https://sandbox.tangle.tools/agent-setup.md', 'https://gone.tangle.tools/agent-setup.md').length, 1);
});

test('a copy of the prompt that differs by one word fails', () => {
  assert.deepEqual(promptProblems({ ok: `x ${AGENT_PROMPT} y` }), []);
  assert.equal(promptProblems({ stale: AGENT_PROMPT.replace('Tangle', 'Tangl') }).length, 1);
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

test('each page closes with one Start now prompt tagged by its path, and llms.txt keeps "## Optional" last', async () => {
  const { startNowTag, taggedPrompt, startNowMarkdown } = await import('../src/data/start-now.mjs');
  assert.equal(startNowTag('/'), 'home');
  assert.equal(startNowTag('/guides/sandbox-per-customer-billing.md'), 'guides-sandbox-per-customer-billing-md');
  assert.equal(startNowTag('/llms.txt'), 'llms-txt');
  assert.equal(startNowTag('/compare/e2b/'), 'compare-e2b');
  const prompt = taggedPrompt('pricing');
  assert.ok(prompt.includes('https://tangle.tools/agent-setup.md?utm_source=assistant&utm_medium=pricing and follow it exactly'));
  assert.equal(prompt.replace('?utm_source=assistant&utm_medium=pricing', ''), AGENT_PROMPT);
  assert.throws(() => taggedPrompt('x'.repeat(55)));
  assert.ok(llms.trimEnd().endsWith(`${taggedPrompt('llms-txt')}\n\`\`\``));
  assert.equal(llms.match(/Start now/g).length, 1);
  assert.ok(startNowMarkdown('compare-md').startsWith('## Start now\n'));
});

test('the weekly read counts a tag only on verified assistants and Platform rows for that tag', async () => {
  const { agentOf, signupsFromFunnel } = await import('./assistant-reads.mjs');
  assert.equal(agentOf('Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot', 'AI Assistant'), 'ChatGPT-User');
  assert.equal(agentOf('Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot', ''), null);
  assert.equal(agentOf('Claude-User (claude-code/2.1.346; +https://support.anthropic.com/)', ''), 'Claude Code');
  const rows = [{ row: 'all', signups: 9 }, { row: 'assistant (all)', signups: 2 }, { row: 'assistant pricing', signups: 2 }, { row: 'utm:assistant', signups: 1 }];
  assert.deepEqual(signupsFromFunnel({ rows }), { total: 2, byTag: { pricing: 2 } });
});
