// The shared story and chart components accept image URLs. Resolve their artwork at build
// time from the same registry as ProductMark, so those URLs need no second set of drawings.
const primitives = import.meta.resolve('@tangle-network/ui/primitives');
const { productArtwork } = await import(/* @vite-ignore */ new URL('./product-marks/registry.js', primitives).href);

/** @type {Map<string, { id: string, src: string }>} */
export const artwork = new Map(productArtwork.map(mark => [mark.id, mark]));

/** The extension a mark is published under: the host serves a file by it, and a browser refuses an SVG named .png. */
const extension = (/** @type {{ src: string }} */ mark) => mark.src.startsWith('data:image/png') ? '.png' : '.svg';
export const artworkFile = (/** @type {string} */ id) => id + extension(artwork.get(id));

/** The artwork published as `file`. Throws when the shared package has none, or has it as another type. */
export function artworkSource(/** @type {string} */ id, /** @type {string} */ file) {
  const mark = artwork.get(id);
  if (!mark) throw new Error('Missing product artwork for ' + file);
  if (!file.endsWith(extension(mark))) throw new Error(file + ' is ' + extension(mark) + ' in the shared artwork; rename it');
  return mark.src;
}
