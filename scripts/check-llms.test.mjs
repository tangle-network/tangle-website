import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { catalogProblems, extractUrls, headerProblems, llmsFormatProblems, promptProblems } from './check-llms.mjs';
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
