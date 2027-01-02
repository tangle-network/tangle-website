// /parallel-agents.json: the table on /guides/run-coding-agents-in-parallel/ as plain data, at an address that stays.
import type { APIRoute } from 'astro';
import { RUN } from '../data/parallel-run';

export const GET: APIRoute = ({ site }) => Response.json({
  title: `${RUN.rows.length} coding agents at once, each in its own Tangle sandbox`,
  page: new URL('/guides/run-coding-agents-in-parallel/', site).href,
  published_by: 'Tangle, which sells these sandboxes',
  quote: 'Free to quote and reuse. Please link to the page.',
  recorded_at: RUN.recordedAt,
  repository: RUN.repo,
  model: RUN.modelId,
  method: 'One run on production. All agents were launched together, each in a sandbox of its own. An agent’s seconds run from its first moment of work to its last. The total runs from the launch until every agent was done. Amounts are the lines of the billing record for that sandbox. The tests ran in the same sandbox after the agent finished.',
  total_seconds: RUN.seconds,
  total_usd: Number((RUN.machineUsd + RUN.modelUsd).toFixed(6)),
  sandboxes_usd: Number(RUN.machineUsd.toFixed(6)),
  model_usd: Number(RUN.modelUsd.toFixed(6)),
  tests_before: { passing: RUN.before, failing: RUN.failing },
  agents: RUN.rows.map((row) => ({
    task: row.task, agent: row.agent, seconds: row.seconds, changed_code: row.changedCode,
    tests_after: { passing: row.passing, failing: row.failing }, sandbox_usd: row.machineUsd, model_usd: row.modelUsd,
  })),
});
