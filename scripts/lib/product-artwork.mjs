// The shared story and chart components accept image URLs. Resolve their artwork at build
// time from the same registry as ProductMark, so those URLs need no second set of drawings.
const primitives = import.meta.resolve('@tangle-network/ui/primitives');
const { productArtwork } = await import(/* @vite-ignore */ new URL('./product-marks/registry.js', primitives).href);

/** @type {Map<string, { id: string, src: string }>} */
export const artwork = new Map(productArtwork.map(mark => [mark.id, mark]));
