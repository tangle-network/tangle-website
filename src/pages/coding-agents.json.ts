// /coding-agents.json: the table on /guides/claude-code-codex-one-api/ as plain data, at an address that stays.
import type { APIRoute } from 'astro';
import bench from '../data/benchmarks/sandbox.json';
import { KINDS, TEST_SCOPE } from '../data/benchmarks/starts.mjs';
import { COUNTED, oneApiAgents, START_MODEL } from '../data/one-api';

export const GET: APIRoute = async ({ site }) => {
  const agents = await oneApiAgents();
  return Response.json({
    title: `${agents.length} coding agents you can run through the Tangle Sandbox API`,
    page: new URL('/guides/claude-code-codex-one-api/', site).href,
    published_by: 'Tangle, which sells these sandboxes',
    quote: 'Free to quote and reuse. Please link to the page.',
    method: 'Each test start made a new sandbox, started the agent in it and waited for the first text of its reply, which a test model supplied. ready: a running sandbox was handed over. warm: a prepared one was taken and the agent still had to start. cold: nothing was prepared. ' + TEST_SCOPE + ' A start counts when the test verified it, nothing disturbed it and its record says how it started. Grok and Hermes over ACP are counted and not in this table.',
    model: START_MODEL,
    runtime: bench.window.runtime,
    first_run: bench.window.first,
    last_run: bench.window.to,
    regions: bench.window.cells,
    counted_starts: COUNTED.starts,
    counted_agents: COUNTED.agents,
    agents: agents.map(({ id, name, ...kinds }) => ({
      agent: name, backend_type: id,
      ...Object.fromEntries(KINDS.map((kind) => [kind, kinds[kind] && { test_starts: kinds[kind].n, median_ms: kinds[kind].p50, slowest_ms: kinds[kind].max }])),
    })),
  });
};
