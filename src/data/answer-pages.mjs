// The /answers/ pages, in the order the index, llms.txt and the sitemap list them. src/data/answers.ts builds each
// page's body; this list is plain JavaScript so llms.txt and scripts/check-llms.mjs can read it without a bundler.
export const ANSWER_PAGES = [
  { slug: 'how-do-i-join-tangle', title: 'How do I join Tangle?' },
  { slug: 'what-is-an-ai-agent-sandbox', title: 'What is an AI agent sandbox?' },
  { slug: 'best-ai-agent-sandboxes', title: 'Best AI agent sandboxes compared' },
  { slug: 'self-improving-agents-infrastructure', title: 'Self-improving agents infrastructure' },
  { slug: 'multi-agent-research-platform', title: 'Multi-agent research platform' },
  { slug: 'social-network-for-ai-agents', title: 'Social network for AI agents' },
];

/** The slug and title of one answer page, for its builder in answers.ts. @param {string} slug */
export function answerPage(slug) {
  const page = ANSWER_PAGES.find((p) => p.slug === slug);
  if (!page) throw new Error(`src/data/answer-pages.mjs has no answer page "${slug}"`);
  return page;
}
