/**
 * The models /router/ lists, with their prices from Router's public directory. A model leaves the page while the directory
 * says it is unavailable, so the page never sells one that cannot answer. A model nobody called lately has no status.
 */
export const MODELS_URL = 'https://router.tangle.tools/models.json';

/**
 * Picked by hand, one or two from each maker. The directory's own names are not always readable.
 * @type {[id: string, name: string, maker: string, more?: { ownKey: true }][]}
 */
const PICKS = [
  ['google/gemini-4-argon', 'Gemini 4 Argon', 'Google'],
  ['google/gemini-3.8-flash', 'Gemini 3.8 Flash', 'Google'],
  ['moonshot/kimi-k3', 'Kimi K3', 'Moonshot AI', { ownKey: true }], // needs the caller's own key for now
  ['fireworks/glm-5p3', 'GLM 5.3', 'Z.ai'],
  ['fireworks/qwen3p8-max', 'Qwen3.8 Max', 'Alibaba'],
  ['deepseek/deepseek-v4.1-flash', 'DeepSeek V4.1 Flash', 'DeepSeek'],
  ['minimax/minimax-m3', 'MiniMax M3', 'MiniMax'],
  ['mistral/codestral-latest', 'Codestral', 'Mistral'],
];

/** @typedef {{ id: string, name: string, maker: string, input: number, output: number, ownKey?: true }} RouterModel */

/** @param {any} body @returns {RouterModel[]} */
export function routerModels(body) {
  const listed = Array.isArray(body) ? body : body?.data ?? body?.models;
  if (!Array.isArray(listed) || !listed.length) throw new Error(`${MODELS_URL} lists no models`);
  return PICKS.flatMap(([id, name, maker, more]) => {
    const found = listed.find((model) => model.id === id), price = found?.display_pricing;
    if (!found || found.availability?.status === 'unavailable' || price?.unit !== 'million_tokens' || !(price.input >= 0) || !(price.output >= 0)) return [];
    return [{ id, name, maker, input: price.input, output: price.output, ...more }];
  });
}

/** @returns {Promise<RouterModel[]>} */
export async function fetchRouterModels() {
  const response = await fetch(MODELS_URL, { headers: { accept: 'application/json' } });
  if (!response.ok) throw new Error(`${MODELS_URL} returned ${response.status}`);
  const models = routerModels(await response.json());
  if (!models.length) throw new Error(`${MODELS_URL}: none of the models /router/ lists is being served`);
  return models;
}
