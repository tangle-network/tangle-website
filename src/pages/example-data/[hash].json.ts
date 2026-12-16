import type { APIRoute } from 'astro';
import { homeExamples } from '../../data/examples';

// Every example the home page's editor can open, as one file named by its contents (src/data/examples.ts).
export { homeExamplePaths as getStaticPaths } from '../../data/examples';

export const GET: APIRoute = () => new Response(homeExamples.body, { headers: { 'Content-Type': 'application/json' } });
