import type { APIRoute } from 'astro';
import { prepare } from '../../data/terminal-frames';

export { recordingPaths as getStaticPaths } from '../../data/terminal-frames';
export const GET: APIRoute = async ({ params }) =>
  new Response(JSON.stringify(await prepare(params.id!)), { headers: { 'Content-Type': 'application/json' } });
