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
export const GET: APIRoute = ({ props }) => fetch(props.src);
