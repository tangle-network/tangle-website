// Several connector IDs can open the same app. Keep them all available to the picker.
/** @param {Record<string, string[]>} connectors */
export function hubApps(connectors) {
  const apps = Object.entries(connectors).map(([id, [title]]) => ({
    id, name: id === 'twitter' ? 'X (Twitter)' : title,
  }));
  const appCount = new Set(apps.map(app => app.name)).size;
  return { apps, appCount };
}
