// /compare.md: the compare tables as Markdown, with every rival cell's source, for agents that fetch .md copies.
import type { APIRoute } from 'astro';
import { e2bBill, e2bMarkdown } from '../data/e2b-bill.mjs';
import { FIRST_TOPUP_MIN_USD } from '../data/first-topup.mjs';
import { tangleFacts } from '../data/facts';
import { checkedLine, tableMarkdown, tangleRouterCells, tangleSandboxCells } from '../data/compare-table';
import { DAYTONA_CHECKED, ROUTER_RIVALS, ROUTER_ROWS, SANDBOX_RIVALS, SANDBOX_ROWS } from '../data/rival-facts';
import { GUIDE_SLUGS, guideMdPath } from '../data/guides';
import { startNowMarkdown } from '../data/start-now.mjs';

export const GET: APIRoute = async () => {
  const f = await tangleFacts();
  const sandbox = [{ name: 'Tangle', cells: tangleSandboxCells(f) }, ...SANDBOX_RIVALS.map((r) => ({ name: r.name, cells: r.cells }))];
  const router = [{ name: 'Tangle Router', cells: tangleRouterCells(f) }, ...ROUTER_RIVALS.map((r) => ({ name: r.name, cells: r.cells }))];
  const wins = (rs: { name: string; wins: string[] }[]) => rs.flatMap((r) => [`### ${r.name}`, '', ...r.wins.map((w) => `- ${w}`), '']);
  const body = [
    '# Tangle compared with E2B, Modal, Daytona, Northflank, Fly.io Sprites, Vercel Sandbox, Cloudflare Sandbox, OpenRouter and LiteLLM',
    '',
    checkedLine + ` Daytona figures updated ${DAYTONA_CHECKED}.`,
    '',
    'Page: https://tangle.tools/compare/',
    '',
    ...e2bMarkdown(e2bBill(f.rate, FIRST_TOPUP_MIN_USD)),
    '## Sandboxes',
    '',
    tableMarkdown(SANDBOX_ROWS, sandbox),
    '',
    '## Where each sandbox rival is the better pick',
    '',
    ...wins(SANDBOX_RIVALS),
    '## Model routers',
    '',
    tableMarkdown(ROUTER_ROWS, router),
    '',
    '## Where each router rival is the better pick',
    '',
    ...wins(ROUTER_RIVALS),
    '## Guides',
    '',
    ...GUIDE_SLUGS.map((s) => `- https://tangle.tools${guideMdPath(s)}`),
    '',
    startNowMarkdown('compare-md'),
  ].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
};
