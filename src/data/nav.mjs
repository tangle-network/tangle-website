// One set of destinations for the header, the phone menu and the footer. The company's own pages come from
// @tangle-network/ui, which gives every Tangle site the same ones; case studies and industries are this site's.
import { tangleSite } from '@tangle-network/ui/site-frame';

const site = tangleSite('');

/** @typedef {{ label: string, href: string, line: string }} MenuLink */

/** Industry pages. The menu and the footer column appear with the first page listed here.
 * @type {MenuLink[]} */
export const INDUSTRIES = [];

/** @type {MenuLink[]} */
export const CASE_STUDIES = [
  { label: 'Rocket engine', href: '/case-studies/rocket-engine/', line: 'How a fleet of agents designed one overnight' },
  { label: 'A Prettier bug, fixed', href: '/watch/prettier-bootstrap/', line: 'One agent found the cause and fixed it' },
];

export const MENUS = [{ label: 'Products', links: site.products }, { label: 'Case studies', links: CASE_STUDIES }, { label: 'Industries', links: INDUSTRIES }].filter((menu) => menu.links.length);

export const NAV_LINKS = [
  { label: 'Benchmarks', href: '/benchmarks/' },
  { label: 'Pricing', href: '/pricing/' },
  { label: 'Docs', href: 'https://docs.tangle.tools' },
  { label: 'Blog', href: '/blog/' },
];

export const SIGN_IN = 'https://sandbox.tangle.tools/login?mode=login&returnTo=%2Fdashboard';

const plain = (/** @type {MenuLink[]} */ links) => links.map(({ label, href }) => ({ label, href }));
export const FOOTER = [
  { heading: 'Products', links: [...plain(site.products), { label: 'App connections', href: 'https://docs.tangle.tools/sandbox/connections' }, { label: 'Pricing', href: '/pricing/' }] },
  { heading: 'Case studies', links: plain(CASE_STUDIES) },
  { heading: 'Industries', links: plain(INDUSTRIES) },
  { heading: 'Developers', links: site.developers },
  { heading: 'Company', links: site.company },
  { heading: 'Trust', links: site.trust },
].filter((column) => column.links.length);
