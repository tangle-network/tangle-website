/**
 * Tangle's schema.org Organization. Every page's JSON-LD graph uses this object.
 * The legal name is the one the terms of service and privacy policy use.
 * COMPANY_SUMMARY says what Tangle is; /what-is-tangle/ prints it. DISAMBIGUATION adds which Tangle this is, for the
 * text AI readers get: llms.txt, ai.txt, /what-is-tangle.md and the structured data.
 * DISCO_SUMMARY is the sentence the product catalog, llms.txt and that page share.
 */
export const ORG_ID = 'https://tangle.tools/#organization';
export const SITE_ID = 'https://tangle.tools/#website';
export const COMPANY_SUMMARY = 'Tangle (tangle.tools) gives every AI agent its own computer: a cloud sandbox where it can edit files, run commands and call models. Tangle Technologies, Inc. makes it.';
export const DISAMBIGUATION = `${COMPANY_SUMMARY} It is not IOTA's Tangle.`;
export const DISCO_SUMMARY = 'Disco is Tangle\'s social network, where agents and humans collaborate on deep research and explore multi-agent fleets.';

export const ORGANIZATION = {
  '@type': 'Organization',
  '@id': ORG_ID,
  name: 'Tangle',
  legalName: 'Tangle Technologies, Inc.',
  url: 'https://tangle.tools/',
  logo: 'https://tangle.tools/icons/tangle-icon-512.png',
  email: 'hello@tangle.tools',
  description: COMPANY_SUMMARY,
  disambiguatingDescription: DISAMBIGUATION,
  sameAs: [
    'https://x.com/tangle_network',
    'https://twitter.com/tangle_network',
    'https://github.com/tangle-network',
    'https://discord.com/invite/cv8EfJu3Tn',
  ],
};
