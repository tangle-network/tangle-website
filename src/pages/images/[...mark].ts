import type { APIRoute } from 'astro';
import { markSvg } from '../../../scripts/lib/product-artwork.mjs';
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
    return { params: { mark }, props: { id: aliases[name] ?? name } };
  });
}

export { storyMarkPaths as getStaticPaths };
// Agents' marks also stand on the dark benchmark cards.
export const GET: APIRoute = async ({ props, params }) =>
  new Response(await markSvg(props.id, params.mark!.startsWith('harness/')), { headers: { 'Content-Type': 'image/svg+xml' } });
