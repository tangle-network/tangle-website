// One set of destinations for the header, the phone menu and both footers.
export const PRODUCTS = /** @type {const} */ ([
  { label: 'Sandbox', href: 'https://sandbox.tangle.tools', line: 'Run coding agents in the cloud', icon: 'terminal', tone: 'violet' },
  { label: 'Router', href: 'https://router.tangle.tools', line: 'Call models through one API', icon: 'route', tone: 'teal' },
  { label: 'Disco', href: 'https://disco.tangle.tools', line: 'Research a question with agents', icon: 'telescope', tone: 'orange' },
  { label: 'Intelligence', href: 'https://intelligence.tangle.tools', line: 'Trace agent runs, costs and errors', icon: 'activity', tone: 'blue' },
]);

export const PRODUCT_LINKS = PRODUCTS.map(({ label, href }) => ({ label, href }));

export const NAV_LINKS = [
  { label: 'Benchmarks', href: '/benchmarks/' },
  { label: 'Pricing', href: '/pricing/' },
  { label: 'Docs', href: 'https://docs.tangle.tools' },
  { label: 'Blog', href: '/blog/' },
];

export const SIGN_IN = 'https://sandbox.tangle.tools/login?mode=login&returnTo=%2Fdashboard';

/** @param {string} path @param {string} href */
export function currentSection(path, href) {
  return href.startsWith('/') && (path === href.slice(0, -1) || path.startsWith(href));
}
