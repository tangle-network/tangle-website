// /compare/runloop.md: the page as Markdown, for a coding agent that does the move.
import type { APIRoute } from 'astro';
import { runloopMarkdown } from '../../data/runloop-page';

export const GET: APIRoute = async () => new Response(await runloopMarkdown(), {
  headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
});
