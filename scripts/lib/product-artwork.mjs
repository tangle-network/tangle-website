// The shared story and chart components accept image URLs. Resolve their artwork at build
// time from the same registry as ProductMark, so those URLs need no second set of drawings.
const primitives = import.meta.resolve('@tangle-network/ui/primitives');
const { productArtwork } = await import(/* @vite-ignore */ new URL('./product-marks/registry.js', primitives).href);

/** @type {Map<string, { id: string, src: string, mono?: boolean, plate?: string }>} */
export const artwork = new Map(productArtwork.map(mark => [mark.id, mark]));

/**
 * A shared mark as an SVG file, whatever type of picture the package holds. The host serves a file by its extension, so
 * an address that named the type would break when a mark is redrawn in another one. A mark on its own ground gets the
 * rounded corners the shared component gives it (`plate`). `chip` puts white behind a one-colour mark, which is black in
 * an image and would vanish on a dark page.
 */
export async function markSvg(/** @type {string} */ id, chip = false) {
  const mark = artwork.get(id);
  if (!mark) throw new Error('Missing product artwork for ' + id);
  const bytes = Buffer.from(await (await fetch(mark.src)).arrayBuffer());
  const type = bytes[0] === 0x89 ? 'png' : bytes[0] === 0xff ? 'jpeg' : bytes.subarray(0, 4).toString() === 'RIFF' ? 'webp' : 'svg+xml';
  const white = chip && mark.mono;
  const radius = 24 * parseFloat(mark.plate ?? '0') / 100;
  if (type === 'svg+xml' && !white && !radius) return bytes.toString();
  return `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="${white ? '-2 -2 28 28' : '0 0 24 24'}">
    ${white ? '<rect x="-2" y="-2" width="28" height="28" rx="5" fill="white"/>' : ''}
    <clipPath id="plate"><rect width="24" height="24" rx="${radius}"/></clipPath>
    <image width="24" height="24" clip-path="url(#plate)" href="data:image/${type};base64,${bytes.toString('base64')}"/>
  </svg>`;
}
