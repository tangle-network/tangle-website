/**
 * One schema.org graph for every HTML page: Organization, WebSite, WebPage, and a SoftwareApplication
 * per product in public/.well-known/tangle-products.json. Sandbox offers and the Router description
 * are filled from the live rate card and the live model catalog.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ORGANIZATION, ORG_ID, SITE_ID } from './organization.mjs';
import { PLANS, planPrice, shownFeatures } from './plans.mjs';
import { sandboxPriceSentence } from './sandbox-hour.mjs';
import { routerCatalogSentence } from './router-catalog.mjs';

const SITE = 'https://tangle.tools/';

export function readCatalog(root = process.cwd()) {
  return JSON.parse(readFileSync(join(root, 'public/.well-known/tangle-products.json'), 'utf8'));
}

/** @param {{ name: string, url: string }[]} items */
export function breadcrumbNode(items) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

/** @param {[string, string][]} pairs question, answer. Tags in the answer are dropped. */
export function faqNode(pairs) {
  return {
    '@type': 'FAQPage',
    mainEntity: pairs.map(([name, text]) => ({
      '@type': 'Question',
      name,
      acceptedAnswer: { '@type': 'Answer', text: String(text).replace(/<[^>]+>/g, '') },
    })),
  };
}

function sandboxOffers(rates) {
  return [
    ...PLANS.map((plan) => ({
      '@type': 'Offer',
      name: plan.name,
      price: (plan.monthlyPriceCents / 100).toFixed(2),
      priceCurrency: 'USD',
      description: `${planPrice(plan)} a month. ${shownFeatures(plan).map((feature) => feature.text).join('. ')}.`,
      url: 'https://tangle.tools/pricing/',
    })),
    {
      '@type': 'Offer',
      name: 'Standard machine',
      priceCurrency: 'USD',
      description: sandboxPriceSentence(rates),
      url: 'https://tangle.tools/pricing/',
    },
    {
      '@type': 'Offer',
      name: 'Minimum hourly charge',
      price: rates.minChargeHourUsd.toFixed(2),
      priceCurrency: 'USD',
      description: 'Billed per second. A running sandbox is never charged below this hourly rate.',
      url: 'https://sandbox.tangle.tools/v1/pricing/sandboxes',
    },
    {
      '@type': 'Offer',
      name: 'Sandbox usage',
      priceCurrency: 'USD',
      url: 'https://sandbox.tangle.tools/v1/pricing/sandboxes',
      priceSpecification: [
        { name: 'CPU', price: rates.cpuCoreHourUsd, unitText: 'vCPU-hour' },
        { name: 'Memory', price: rates.memoryGBHourUsd, unitText: 'GB-hour' },
        { name: 'Disk', price: rates.diskGBHourUsd, unitText: 'GB-hour' },
      ].map((spec) => ({ '@type': 'UnitPriceSpecification', priceCurrency: 'USD', ...spec })),
    },
  ];
}

export function productNodes({ rates, router, catalog = readCatalog() }) {
  return catalog.products.filter(({ id }) => id !== 'intelligence').map((product) => {
    const node = {
      '@type': 'SoftwareApplication',
      '@id': `https://tangle.tools/#${product.id}`,
      name: product.name,
      url: product.url,
      applicationCategory: product.id === 'disco-agent' ? 'SocialNetworkingApplication' : 'DeveloperApplication',
      description: product.id === 'tangle-router' ? `${product.does} ${routerCatalogSentence(router)}` : product.does,
      provider: { '@id': ORG_ID },
    };
    if (product.id === 'sandbox-sdk') {
      node.operatingSystem = 'Linux (hosted)';
      node.offers = sandboxOffers(rates);
    }
    return node;
  });
}

/**
 * @param {{ rates: object, router: object, page: { url: string, title: string, description: string }, extra?: object[], catalog?: object }} args
 */
export function entityGraph({ rates, router, page, extra = [], catalog }) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      ORGANIZATION,
      {
        '@type': 'WebSite',
        '@id': SITE_ID,
        name: 'Tangle',
        url: SITE,
        publisher: { '@id': ORG_ID },
        inLanguage: 'en-US',
      },
      {
        '@type': 'WebPage',
        '@id': `${page.url}#webpage`,
        url: page.url,
        name: page.title,
        description: page.description,
        isPartOf: { '@id': SITE_ID },
        about: { '@id': ORG_ID },
        inLanguage: 'en-US',
      },
      ...productNodes({ rates, router, catalog }),
      ...extra,
    ],
  };
}

/** Problems in one HTML document's JSON-LD. Empty means the blocks parse and name the organization and website. */
export function jsonLdProblems(html) {
  const blocks = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)];
  if (!blocks.length) return ['no JSON-LD'];
  const problems = [];
  const nodes = [];
  for (const match of blocks) {
    let data;
    try {
      data = JSON.parse(match[1]);
    } catch (error) {
      problems.push(`invalid JSON-LD: ${error.message}`);
      continue;
    }
    if (data['@context'] !== 'https://schema.org') problems.push('JSON-LD @context is not https://schema.org');
    const list = data['@graph'] ?? [data];
    if (!Array.isArray(list) || !list.length) problems.push('JSON-LD has no nodes');
    for (const node of list) {
      if (!node || typeof node !== 'object') {
        problems.push('JSON-LD node is not an object');
        continue;
      }
      if (!node['@type']) problems.push('JSON-LD node is missing @type');
      nodes.push(node);
    }
  }
  if (!nodes.some((node) => node['@type'] === 'Organization' && node['@id'] === ORG_ID)) {
    problems.push(`JSON-LD has no Organization ${ORG_ID}`);
  }
  if (!nodes.some((node) => node['@type'] === 'WebSite' && node['@id'] === SITE_ID)) {
    problems.push(`JSON-LD has no WebSite ${SITE_ID}`);
  }
  const sandbox = nodes.find((node) => node['@id'] === 'https://tangle.tools/#sandbox-sdk');
  if (sandbox && !sandbox.offers?.some((offer) => offer.name === 'Standard machine' || offer.name === 'Minimum hourly charge')) {
    problems.push('Sandbox JSON-LD is missing the standard machine or the minimum charge');
  }
  return problems;
}
