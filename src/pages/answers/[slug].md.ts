import type { APIRoute } from 'astro';
import { ANSWER_SLUGS, answerMarkdown, loadAnswer } from '../../data/answers';

export const getStaticPaths = () => ANSWER_SLUGS.map((slug) => ({ params: { slug } }));

export const GET: APIRoute = async ({ params }) => new Response(answerMarkdown(await loadAnswer(params.slug!)), {
  headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
});
