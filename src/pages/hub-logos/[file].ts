import type { APIRoute } from 'astro';
import { markSvg } from '../../../scripts/lib/product-artwork.mjs';
import logos from '../../data/hub-logos.json';

function hubMarkPaths() {
  return [...new Set(Object.values(logos))].filter(file => file.endsWith('.svg')).map(file => ({ params: { file } }));
}
export { hubMarkPaths as getStaticPaths };

export const GET: APIRoute = async ({ params }) =>
  new Response(await markSvg(params.file!.slice(0, -4)), { headers: { 'Content-Type': 'image/svg+xml' } });
