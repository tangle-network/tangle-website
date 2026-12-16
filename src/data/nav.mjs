/**
 * The header links on every tangle.tools page. The home header (src/components/Header.astro) and the
 * shared SiteNav in BaseLayout both read this list, so the two headers cannot drift apart again: they
 * had different links and order until 2026-12-14.
 */
export const NAV_LINKS = [
  { label: 'Sandbox', href: 'https://sandbox.tangle.tools', external: true },
  { label: 'Router', href: 'https://router.tangle.tools', external: true },
  { label: 'Build', href: '/#build' },
  { label: 'Pricing', href: '/pricing/' },
  { label: 'Benchmarks', href: '/benchmarks/' },
  { label: 'Docs', href: 'https://docs.tangle.tools', external: true },
  { label: 'Blog', href: '/blog/' },
];

// The homepage and shared site footer expose the same public products.
export const PRODUCT_LINKS = [
  { label: 'Sandbox', href: 'https://sandbox.tangle.tools' },
  { label: 'Router', href: 'https://router.tangle.tools' },
  { label: 'Browser', href: 'https://browser.tangle.tools' },
  { label: 'Disco', href: 'https://disco.tangle.tools' },
  { label: 'GTM', href: 'https://gtm.tangle.tools' },
  { label: 'Intelligence', href: 'https://intelligence.tangle.tools' },
];
