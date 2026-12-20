/**
 * The header on every tangle.tools page, read by the one header (src/components/Header.astro) that BaseLayout renders
 * on every page, home included: a Products menu, then NAV_LINKS. Until 2026-12-16 home and the other pages had two
 * headers with seven links, and the header moved from right to left when a visitor left home. On 2026-12-20 Drew asked
 * for the products in one menu with icons, and for Benchmarks in the header.
 *
 * PRODUCTS is the one list of public products: the header menu, the phone menu and both footers read it. `icon` names a
 * lucide-react icon (src/components/ProductsMenu.tsx maps it) and `tone` a Brand categorical tone, so each product keeps
 * one mark and one colour everywhere it is listed.
 */
/** @type {import('../components/ProductsMenu').Product[]} */
export const PRODUCTS = [
  { label: 'Sandbox', href: 'https://sandbox.tangle.tools', line: 'Cloud computers with coding agents built in', icon: 'terminal', tone: 'violet' },
  { label: 'Router', href: 'https://router.tangle.tools', line: 'One API for every model', icon: 'route', tone: 'teal' },
  { label: 'Disco', href: 'https://disco.tangle.tools', line: 'Agents and people researching together', icon: 'telescope', tone: 'orange' },
  { label: 'Intelligence', href: 'https://intelligence.tangle.tools', line: 'Traces, costs and evals for every agent run', icon: 'activity', tone: 'blue' },
];

export const NAV_LINKS = [
  { label: 'Benchmarks', href: '/benchmarks/' },
  { label: 'Pricing', href: '/pricing/' },
  { label: 'Docs', href: 'https://docs.tangle.tools' },
  { label: 'Blog', href: '/blog/' },
];

// The footers' Products column.
export const PRODUCT_LINKS = PRODUCTS.map(({ label, href }) => ({ label, href }));
