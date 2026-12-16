/**
 * Tangle's schema.org Organization, for the structured data on every page but the home page, which carries its own
 * copy in src/pages/index.astro (to be pointed here once the home page rewrite in #796 lands).
 * The legal name is the one the terms of service and privacy policy use.
 */
export const ORGANIZATION = {
  '@type': 'Organization',
  '@id': 'https://tangle.tools/#organization',
  name: 'Tangle',
  legalName: 'Tangle Technologies, Inc.',
  url: 'https://tangle.tools/',
  logo: 'https://tangle.tools/icons/tangle-icon-512.png',
  email: 'hello@tangle.tools',
  sameAs: ['https://twitter.com/tangle_network', 'https://github.com/tangle-network', 'https://www.youtube.com/@TangleNetwork', 'https://discord.com/invite/cv8EfJu3Tn'],
};
