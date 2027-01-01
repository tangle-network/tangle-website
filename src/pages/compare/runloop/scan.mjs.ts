// /compare/runloop/scan.mjs: the script that lists the Runloop calls in a project.
import type { APIRoute } from 'astro';
import { runloopLimits } from '../../../data/runloop-page';
import { runloopScan } from '../../../data/runloop-scan.mjs';

export const GET: APIRoute = async () => new Response(runloopScan(await runloopLimits()), {
  headers: { 'Content-Type': 'text/javascript; charset=utf-8' },
});
