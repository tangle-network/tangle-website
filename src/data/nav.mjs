// One set of destinations for the header, the phone menu and the footer.
import { TRUST_CENTER_URL } from './compliance';

/** @typedef {{ label: string, href: string, line: string }} MenuLink */

/** @type {MenuLink[]} */
export const PRODUCTS = [
  { label: 'Sandbox', href: '/sandbox/', line: 'A cloud computer for each agent' },
  { label: 'Router', href: '/router/', line: 'Call models through one API' },
  { label: 'Disco', href: '/disco/', line: 'Research by people and agents' },
];

/** Industry pages. The menu and the footer column appear with the first page listed here.
 * @type {MenuLink[]} */
export const INDUSTRIES = [];

/** @type {MenuLink[]} */
export const CASE_STUDIES = [
  { label: 'Rocket engine', href: '/case-studies/rocket-engine/', line: 'How a fleet of agents designed one overnight' },
];

export const MENUS = [{ label: 'Products', links: PRODUCTS }, { label: 'Case studies', links: CASE_STUDIES }, { label: 'Industries', links: INDUSTRIES }].filter((menu) => menu.links.length);

export const NAV_LINKS = [
  { label: 'Benchmarks', href: '/benchmarks/' },
  { label: 'Pricing', href: '/pricing/' },
  { label: 'Docs', href: 'https://docs.tangle.tools' },
  { label: 'Blog', href: '/blog/' },
];

export const SIGN_IN = 'https://sandbox.tangle.tools/login?mode=login&returnTo=%2Fdashboard';

const plain = (/** @type {MenuLink[]} */ links) => links.map(({ label, href }) => ({ label, href }));
export const FOOTER = [
  { heading: 'Products', links: [...plain(PRODUCTS), { label: 'App connections', href: 'https://docs.tangle.tools/sandbox/connections' }, { label: 'Pricing', href: '/pricing/' }] },
  { heading: 'Case studies', links: plain(CASE_STUDIES) },
  { heading: 'Industries', links: plain(INDUSTRIES) },
  { heading: 'Developers', links: [
    { label: 'Docs', href: 'https://docs.tangle.tools' },
    { label: 'SDK reference', href: 'https://docs.tangle.tools/sandbox/sdk-typescript' },
    { label: 'Install the CLI', href: '/cli/' },
    { label: 'Set up your agent', href: '/agent/' },
    { label: 'Guides', href: '/guides/' },
    { label: 'Benchmarks', href: '/benchmarks/' },
    { label: 'Status', href: '/status/' },
    { label: 'llms.txt', href: '/llms.txt' },
  ] },
  { heading: 'Company', links: [
    { label: 'About', href: '/what-is-tangle/' },
    { label: 'Blog', href: '/blog/' },
    { label: 'Compare', href: '/compare/' },
    { label: 'Answers', href: '/answers/' },
    { label: 'Release notes', href: '/releases/' },
    { label: 'Brand kit', href: '/brand-kit' },
  ] },
  { heading: 'Trust', links: [
    { label: 'Security', href: '/security/' },
    { label: 'Trust Center', href: TRUST_CENTER_URL },
    { label: 'Privacy', href: '/privacy-policy' },
    { label: 'Terms', href: '/terms-of-service' },
    { label: 'Sub-processors', href: '/sub-processors' },
  ] },
].filter((column) => column.links.length);

/** @param {string} path @param {string} href */
export function currentSection(path, href) {
  return href.startsWith('/') && (path === href.slice(0, -1) || path.startsWith(href));
}
