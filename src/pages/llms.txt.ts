import type { APIRoute } from 'astro';
import { fetchRates, renderLlms } from '../data/llms-full.mjs';
import { fetchPlanLimits } from '../data/plan-limits.mjs';
import { fetchRouterCatalog } from '../data/router-catalog.mjs';

// https://tangle.tools/llms.txt: src/data/llms.md with its figures filled in from the site's sources each deploy.
export const GET: APIRoute = async () => new Response(renderLlms({
  rates: await fetchRates(),
  limits: await fetchPlanLimits(),
  router: await fetchRouterCatalog(),
}), {
  headers: { 'Content-Type': 'text/plain; charset=utf-8' },
});
