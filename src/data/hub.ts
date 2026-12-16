// The 16 December 2026 Hub catalog. Regenerate with scripts/refresh-hub.mjs.
import connectors from './hub-connectors.json';

export const hub = 'https://id.tangle.tools/app/integrations';
export const catalog = Object.entries(connectors).map(([id, [name]]) => ({
  id, name: id === 'twitter' ? 'X (Twitter)' : name,
}));
