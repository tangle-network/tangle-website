import assert from 'node:assert/strict';
import { test } from 'node:test';
import { routerCatalogFromHtml, routerCatalogSentence } from '../src/data/router-catalog.mjs';
import { sandboxPriceSentence } from '../src/data/sandbox-hour.mjs';
import { jsonLdProblems } from '../src/data/schema.mjs';

test('the router catalog parser counts models and distinct providers', () => {
  const html = '<span data-testid="model-count">1,024 models</span><p>by Google</p><p>by Google</p><p>by Anthropic</p>';
  const catalog = routerCatalogFromHtml(html);
  assert.equal(catalog.models, 1024);
  assert.equal(catalog.providers, 2);
  assert.match(routerCatalogSentence(catalog), /1,024 models from 2 providers/);
});

test('the standard machine and the minimum charge stay different numbers', () => {
  const sentence = sandboxPriceSentence({
    cpuCoreHourUsd: 0.010445613415710504,
    memoryGBHourUsd: 0.007050789055604591,
    diskGBHourUsd: 0.0007344571932921447,
    minChargeHourUsd: 0.04,
  });
  assert.match(sentence, /is \$0\.0858 an hour on shared cores/);
  assert.match(sentence, /The minimum charge is \$0\.04 an hour/);
});

test('JSON-LD must parse and name the organization, the website and both sandbox prices', () => {
  assert.ok(jsonLdProblems('<script type="application/ld+json">{</script>').some((problem) => problem.includes('invalid JSON-LD')));
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': 'https://tangle.tools/#organization' },
      { '@type': 'WebSite', '@id': 'https://tangle.tools/#website' },
      {
        '@type': 'SoftwareApplication',
        '@id': 'https://tangle.tools/#sandbox-sdk',
        offers: [{ name: 'Standard machine' }, { name: 'Minimum hourly charge' }],
      },
    ],
  };
  assert.deepEqual(jsonLdProblems(`<script type="application/ld+json">${JSON.stringify(graph)}</script>`), []);
  const missing = structuredClone(graph);
  missing['@graph'][2].offers = [];
  assert.ok(jsonLdProblems(`<script type="application/ld+json">${JSON.stringify(missing)}</script>`).some((problem) => problem.includes('minimum')));
});
