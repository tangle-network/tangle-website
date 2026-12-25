import type { APIRoute } from 'astro';
import { artworkSource } from '../../../scripts/lib/product-artwork.mjs';
import logos from '../../data/hub-logos.json';

function hubMarkPaths() {
  return [...new Set(Object.values(logos))].filter(file => !file.endsWith('.webp'))
    .map(file => ({ params: { file }, props: { src: artworkSource(file.slice(0, -4), file) } }));
}
export { hubMarkPaths as getStaticPaths };

export const GET: APIRoute = ({ props }) => fetch(props.src);
