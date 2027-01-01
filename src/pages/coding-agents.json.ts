// /coding-agents.json: the table on /guides/claude-code-codex-one-api/ as plain data, at an address that stays.
import type { APIRoute } from 'astro';
import bench from '../data/benchmarks/sandbox.json';
import { COUNTED, oneApiAgents, START_MODEL } from '../data/one-api';

export const GET: APIRoute = async ({ site }) => {
  const agents = await oneApiAgents();
  return Response.json({
    title: `${agents.length} coding agents you can run through the Tangle Sandbox API`,
    page: new URL('/guides/claude-code-codex-one-api/', site).href,
    published_by: 'Tangle, which sells these sandboxes',
    quote: 'Free to quote and reuse. Please link to the page.',
    method: 'Each test start made a new sandbox, started the agent in it and waited for the first text of its reply, which a test model supplied. A start counts when the test verified it and nothing disturbed it. The first reply arrived in every counted start, also in those of Grok and Hermes over ACP, which are not in this table.',
    model: START_MODEL,
    runtime: bench.window.runtime,
    first_run: bench.window.first,
    last_run: bench.window.to,
    regions: bench.window.cells,
    counted_starts: COUNTED.starts,
    counted_agents: COUNTED.agents,
    agents: agents.map(({ id, name, starts }) => ({ agent: name, backend_type: id, test_starts: starts, first_reply_arrived: starts })),
  });
};
