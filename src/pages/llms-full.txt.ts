import type { APIRoute } from 'astro';
import { buildLlmsFull, fetchRates } from '../data/llms-full.mjs';
import { fetchPlanLimits } from '../data/plan-limits.mjs';
import { fetchRouterCatalog } from '../data/router-catalog.mjs';

// https://tangle.tools/llms-full.txt, prerendered like every page here (output: static) and built from the site's sources each deploy (see src/data/llms-full.mjs).
export const GET: APIRoute = async () => new Response(buildLlmsFull({
  rates: await fetchRates(),
  limits: await fetchPlanLimits(),
  router: await fetchRouterCatalog(),
}), {
  headers: { 'Content-Type': 'text/plain; charset=utf-8' },
});
