// /agent-start-times.json: the table on /guides/claude-code-codex-one-api/ as plain data, at an address that stays.
import type { APIRoute } from 'astro';
import bench from '../data/benchmarks/sandbox.json';
import { oneApiAgents, START_MODEL } from '../data/one-api';

export const GET: APIRoute = async ({ site }) => {
  const agents = await oneApiAgents();
  return Response.json({
    title: `First reply of ${agents.length} coding agents in a new Tangle sandbox`,
    page: new URL('/guides/claude-code-codex-one-api/', site).href,
    published_by: 'Tangle, which sells these sandboxes',
    quote: 'Free to quote and reuse. Please link to the page.',
    method: 'Time from the request for a new sandbox to the first text of the agent’s reply. A test model answered at once, so a real model’s thinking time comes on top. Some starts may find a sandbox that was prepared in advance; the runs are not told apart. Only runs the test could verify, with no disturbance, are counted. Median is the nearest rank.',
    model: START_MODEL,
    runtime: bench.window.runtime,
    first_run: bench.window.first,
    last_run: bench.window.to,
    regions: bench.window.cells,
    source: bench.source,
    unit: 'ms',
    agents: agents.map(({ id, name, runs, medianMs, slowestMs, regions }) => ({
      agent: name, backend_type: id, runs, median_ms: medianMs, slowest_ms: slowestMs, runs_by_region: regions,
    })),
  });
};
