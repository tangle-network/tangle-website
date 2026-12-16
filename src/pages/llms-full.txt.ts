import type { APIRoute } from 'astro';
import { buildLlmsFull, fetchRates } from '../data/llms-full.mjs';

// https://tangle.tools/llms-full.txt, prerendered like every page here (output: static) and built from the site's sources each deploy (see src/data/llms-full.mjs).
export const GET: APIRoute = async () => new Response(buildLlmsFull({ rates: await fetchRates() }), {
  headers: { 'Content-Type': 'text/plain; charset=utf-8' },
});
