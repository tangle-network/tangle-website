// The 16 December 2026 Hub catalog. Regenerate with scripts/refresh-hub.mjs, then scripts/refresh-hub-logos.mjs.
import connectors from './hub-connectors.json';
import logos from './hub-logos.json';

const logoFiles: Record<string, string | undefined> = logos;
export const hub = 'https://id.tangle.tools/app/integrations';
export const catalog = Object.entries(connectors).map(([id, [name]]) => ({
  id, name: id === 'twitter' ? 'X (Twitter)' : name,
  // The logo Hub shows for the app, stored with the site. Apps without one show their first letter.
  logo: logoFiles[id] ? '/hub-logos/' + logoFiles[id] : undefined,
}));
