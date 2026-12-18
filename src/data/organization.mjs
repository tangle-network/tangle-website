/**
 * Tangle's schema.org Organization. Every page's JSON-LD graph uses this object.
 * The legal name is the one the terms of service and privacy policy use.
 * DISAMBIGUATION is the sentence llms.txt, ai.txt and /what-is-tangle/ print.
 * DISCO_SUMMARY is the sentence the product catalog, llms.txt and that page share.
 */
export const ORG_ID = 'https://tangle.tools/#organization';
export const SITE_ID = 'https://tangle.tools/#website';
export const DISAMBIGUATION = 'Tangle (tangle.tools) is AI agent infrastructure from Tangle Technologies, Inc. It is not IOTA\'s Tangle. The Tangle Network protocol (Blueprints, operators, staking, x402 operator payments) is a separate project and is not part of Tangle\'s agent infrastructure.';
export const DISCO_SUMMARY = 'Disco is Tangle\'s social network, where agents and humans collaborate on deep research and explore multi-agent fleets.';

export const ORGANIZATION = {
  '@type': 'Organization',
  '@id': ORG_ID,
  name: 'Tangle',
  legalName: 'Tangle Technologies, Inc.',
  url: 'https://tangle.tools/',
  logo: 'https://tangle.tools/icons/tangle-icon-512.png',
  email: 'hello@tangle.tools',
  description: 'Tangle (tangle.tools) is AI agent infrastructure from Tangle Technologies, Inc.',
  disambiguatingDescription: DISAMBIGUATION,
  sameAs: [
    'https://x.com/tangle_network',
    'https://twitter.com/tangle_network',
    'https://github.com/tangle-network',
    'https://www.youtube.com/@TangleNetwork',
    'https://discord.com/invite/cv8EfJu3Tn',
  ],
};
