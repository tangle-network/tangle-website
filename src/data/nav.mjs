/**
 * The five header links on every tangle.tools page, read by the one header (src/components/Header.astro) that
 * BaseLayout renders on every page, home included. Benchmarks, GitHub and the rest live in the footer, and
 * /pricing/ and /compare/ link Benchmarks where it is evidence. Until 2026-12-16 home and the other pages had two
 * headers with seven links, and the header moved from right to left when a visitor left home.
 */
export const NAV_LINKS = [
  { label: 'Sandbox', href: 'https://sandbox.tangle.tools' },
  { label: 'Router', href: 'https://router.tangle.tools' },
  { label: 'Pricing', href: '/pricing/' },
  { label: 'Docs', href: 'https://docs.tangle.tools' },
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
