/**
 * Model and provider counts from the public Router catalog, the same page scripts/check-public.mjs reads.
 * Callers print routerCatalogSentence. Nothing else on the site types a model count.
 */
const CATALOG_URL = 'https://router.tangle.tools/models';

/** @param {string} html */
export function routerCatalogFromHtml(html) {
  const count = /data-testid="model-count"[^>]*>([\d,]+) models/.exec(html)?.[1];
  if (!count) throw new Error('router catalog: the models page has no model count');
  const providers = new Set([...html.matchAll(/>by ([^<]+)</g)].map((match) => match[1]));
  if (!providers.size) throw new Error('router catalog: the models page names no providers');
  return { models: Number(count.replace(/,/g, '')), providers: providers.size, url: CATALOG_URL };
}

let pending;
export function fetchRouterCatalog() {
  pending ??= (async () => {
    const response = await fetch(CATALOG_URL, { headers: { accept: 'text/html' } });
    if (!response.ok) throw new Error(`${CATALOG_URL} returned ${response.status}`);
    return routerCatalogFromHtml(await response.text());
  })();
  return pending;
}

/** One sentence, so a page and llms.txt cannot quote two different counts. */
export function routerCatalogSentence(catalog) {
  return `Tangle Router's public catalog at ${catalog.url} lists ${catalog.models.toLocaleString('en-US')} models from ${catalog.providers} providers.`;
}
