import type { APIRoute } from 'astro';
import { artwork } from '../../../scripts/lib/product-artwork.mjs';
import logos from '../../data/hub-logos.json';

function hubMarkPaths() {
  return [...new Set(Object.values(logos))].filter(file => file.endsWith('.svg')).map(file => {
    const art = artwork.get(file.slice(0, -4));
    if (!art) throw new Error('Missing Hub product artwork for ' + file);
    return { params: { file }, props: { src: art.src } };
  });
}
export { hubMarkPaths as getStaticPaths };

export const GET: APIRoute = ({ props }) => fetch(props.src);
