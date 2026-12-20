import type { APIRoute } from 'astro';
import { artwork } from '../../../scripts/lib/product-artwork.mjs';

// Preserve the published image URLs consumed by saved benchmark records and the story components.
function storyMarkPaths() {
  const agents = 'acp claude-code codex exo factory-droids grok hermes kimi-code nanocode openclaw opencode pi prime-agent'.split(' ');
  const makers = 'anthropic google openai zhipu router-amazon router-anthropic router-cohere router-deepseek router-google router-meta router-microsoft router-mistral router-openai router-qwen'.split(' ');
  const marks = [...agents.map(id => ['harness', id]), ...makers.map(id => ['models', id])];
  return marks.map(([dir, name]) => {
    const id = name === 'zhipu' ? 'zai' : name.replace(/^router-/, '');
    const art = artwork.get(id);
    if (!art) throw new Error('Missing product artwork for ' + id);
    const extension = art.src.startsWith('data:image/png') ? 'png' : 'svg';
    return { params: { mark: dir + '/' + name + '.' + extension }, props: { src: art.src } };
  });
}
export { storyMarkPaths as getStaticPaths };

export const GET: APIRoute = ({ props }) => fetch(props.src);
