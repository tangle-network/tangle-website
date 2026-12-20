import type { APIRoute } from 'astro';
import { artwork } from '../../../scripts/lib/product-artwork.mjs';
import { harnessLogoFiles } from '../../data/harnesses';

// Published image URLs are also used in saved benchmark records and by shared components that take a URL.
function storyMarkPaths() {
  const files = [
    ...[...Object.values(harnessLogoFiles), 'grok.svg'].map(file => 'harness/' + file),
    ...['anthropic', 'google', 'openai', 'zhipu'].map(id => 'models/' + id + '.svg'),
    ...'amazon anthropic cohere deepseek google meta microsoft mistral openai qwen'.split(' ')
      .map(id => 'models/router-' + id + '.svg'),
    ...['github', 'linear', 'slack-colored', 'slack', 'whatsapp-green'].map(id => 'logos/' + id + '.svg'),
    'providers/price/vercel.svg',
  ];
  const aliases: Record<string, string> = { zhipu: 'zai', 'slack-colored': 'slack', 'whatsapp-green': 'whatsapp' };
  return files.map(mark => {
    const name = mark.slice(mark.lastIndexOf('/') + 1, -4).replace(/^router-/, '');
    const art = artwork.get(aliases[name] ?? name);
    if (!art) throw new Error('Missing product artwork for ' + mark);
    return { params: { mark }, props: { src: art.src } };
  });
}

export { storyMarkPaths as getStaticPaths };
export const GET: APIRoute = async ({ props, params }) => {
  const image = await fetch(props.src);
  if (params.mark !== 'harness/grok.svg') return image;

  // Both HTML images and SVG chart images need the white chip behind this monochrome mark.
  const src = Buffer.from(await image.arrayBuffer()).toString('base64');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2 28 28">
    <rect x="-2" y="-2" width="28" height="28" rx="5" fill="white"/>
    <image width="24" height="24" href="data:image/svg+xml;base64,${src}"/>
  </svg>`;
  return new Response(svg, { headers: { 'Content-Type': 'image/svg+xml' } });
};
