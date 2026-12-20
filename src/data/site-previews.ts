import broth from './midnight-broth.json';

// Only the endpoint needs the HTML. Hydrate the switcher with the run facts alone.
export const previewPages = broth.runs.map(({ id, sandboxId, machineUsd }) => ({ id, sandboxId, machineUsd }));
export const previewPrompt = broth.prompt;

export function sitePreviewPaths() {
  return broth.runs.map(({ id, html }) => ({ params: { version: id }, props: { html } }));
}
