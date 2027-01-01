// /compare.md: the compare tables as Markdown, with links to Tangle sources, for agents that fetch .md copies.
import type { APIRoute } from 'astro';
import { e2bBill, e2bMarkdown } from '../data/e2b-bill.mjs';
import { FIRST_TOPUP_MIN_USD } from '../data/first-topup.mjs';
import { tangleFacts } from '../data/facts';
import { tableMarkdown, tangleRouterCells, tangleSandboxCells } from '../data/compare-table';
import { DAYTONA_SESSION, ROUTER_ROWS, SANDBOX_ROWS } from '../data/rival-facts';
import { GUIDE_SLUGS, guideMdPath } from '../data/guides';
import { startNowMarkdown } from '../data/start-now.mjs';

export const GET: APIRoute = async () => {
  const f = await tangleFacts();
  const sandbox = [{ name: 'Tangle', cells: tangleSandboxCells(f) }];
  const router = [{ name: 'Tangle Router', cells: tangleRouterCells(f) }];
  const body = [
    '# Tangle Sandbox prices, run limits and migration',
    '',
    'Page: https://tangle.tools/compare/',
    '',
    '[15 sandbox providers in one table](https://tangle.tools/compare/ai-agent-sandbox-providers.md), with the same sample hour worked out for each.',
    '',
    '[Tangle Sandbox MCP server](https://tangle.tools/compare/mcp/) for Claude Code, Cursor and Codex. Launch `npx -y @tangle-network/agent-provider-tangle` over stdio. Set a lifetime dollar cap on each sandbox for compute and Tangle Router calls.',
    '',
    ...e2bMarkdown(e2bBill(f.rate, FIRST_TOPUP_MIN_USD)),
    '## Sandbox plans and limits',
    '',
    `A [Tangle coding-agent run](https://tangle.tools/compare/daytona/) ${f.plans.payGo.run ? `stops at your dollar cap, with a ${f.plans.payGo.run} ceiling on Pay as you go` : 'goes on as long as your budget lasts; 1 hour unless you set `ttlMs`'}. You set sandbox lifetime separately. Daytona v2 allows ${DAYTONA_SESSION}.`,
    '',
    tableMarkdown(SANDBOX_ROWS, sandbox),
    '',
    '## Tangle Router',
    '',
    tableMarkdown(ROUTER_ROWS, router),
    '',
    '## Guides',
    '',
    ...GUIDE_SLUGS.map((s) => `- https://tangle.tools${guideMdPath(s)}`),
    '',
    startNowMarkdown('compare-md'),
  ].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
};
