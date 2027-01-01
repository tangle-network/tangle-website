// /coding-agents.json: the table on /guides/claude-code-codex-one-api/ as plain data, at an address that stays.
import type { APIRoute } from 'astro';
import bench from '../data/benchmarks/sandbox.json';
import { oneApiAgents, START_MODEL } from '../data/one-api';

export const GET: APIRoute = async ({ site }) => {
  const agents = await oneApiAgents();
  return Response.json({
    title: `${agents.length} coding agents you can run through the Tangle Sandbox API`,
    page: new URL('/guides/claude-code-codex-one-api/', site).href,
    published_by: 'Tangle, which sells these sandboxes',
    quote: 'Free to quote and reuse. Please link to the page.',
    method: 'Each test start made a new sandbox, started the agent in it and waited for the first text of its reply, which a test model supplied. Tangle keeps some sandboxes ready. A start that found one is under sandbox_ready, one that found none under none_ready. Runs that were disturbed, could not be verified or do not say how they started are not counted.',
    model: START_MODEL,
    runtime: bench.window.runtime,
    first_run: bench.window.first,
    last_run: bench.window.to,
    regions: bench.window.cells,
    agents: agents.map(({ id, name, ready, starting }) => ({
      agent: name, backend_type: id,
      sandbox_ready: ready && { test_starts: ready.n, median_ms: ready.p50, slowest_ms: ready.max },
      none_ready: starting && { test_starts: starting.n, median_ms: starting.p50, slowest_ms: starting.max },
    })),
  });
};
