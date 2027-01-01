// /compare/ai-agent-sandbox-providers.md: the page as Markdown, from the same strings.
import type { APIRoute } from 'astro';
import { whichSandboxMarkdown } from '../../data/which-sandbox';

export const GET: APIRoute = async () => new Response(await whichSandboxMarkdown(), {
  headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
});
