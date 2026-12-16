// The 16 December 2026 Hub catalog. Regenerate with scripts/refresh-hub.mjs.
import connectors from './hub-connectors.json';

export const hub = 'https://id.tangle.tools/app/integrations';
export const catalog = Object.entries(connectors).map(([id, [name, auth]]) => ({
  id, name, auth: auth === 'oauth2' ? 'OAuth' : 'API key',
  // The business number has an embedded setup flow on the main connections page.
  href: id === 'whatsapp-business' ? hub : 'https://id.tangle.tools/app/connectors/' + encodeURIComponent(id),
}));
