import type { APIRoute } from 'astro';
import { DISAMBIGUATION, DISCO_SUMMARY } from '../data/organization.mjs';
import { sandboxPriceSentence } from '../data/sandbox-hour.mjs';
import { fetchRouterCatalog, routerCatalogSentence } from '../data/router-catalog.mjs';
import { sandboxRates } from '../components/home/price';

const layers = [
  ['Sandbox', 'Isolated computers where agents can use files, a terminal, and a browser.', 'https://sandbox.tangle.tools/'],
  ['Runtime', 'The execution loop that runs agent work and records what happened.', 'https://docs.tangle.tools/sandbox/agent-runtime'],
  ['Router', 'One API for model access, provider selection, and fallback.', 'https://router.tangle.tools/'],
  ['Integrations', 'Connections, grants, and approvals for the tools an agent needs.', 'https://tangle.tools/#integrations'],
  ['Intelligence', 'Hosted trace analysis for inspecting agent runs.', 'https://intelligence.tangle.tools/'],
];

export const GET: APIRoute = async () => {
  const [rates, router] = await Promise.all([sandboxRates(), fetchRouterCatalog()]);
  const lines = [
    '# What is Tangle?',
    '',
    'Tangle is an infrastructure company for AI agents, with a product lab and a research lab.',
    '',
    'Tangle provides infrastructure for running AI agents, accessing models and inspecting traces. It offers hosted infrastructure; on-premises hosting is planned and is not available today.',
    '',
    DISAMBIGUATION,
    'Its posts are in the series at https://tangle.tools/blog/series/tangle-network-basics/ and https://tangle.tools/blog/series/tangle-protocol/.',
    '',
    '## Five layers for agent work',
    '',
    ...layers.flatMap(([name, description, href]) => {
      const extra = name === 'Sandbox'
        ? ` ${sandboxPriceSentence(rates)} Read [what an AI agent sandbox is](https://tangle.tools/answers/what-is-an-ai-agent-sandbox/) and [how the main sandboxes compare](https://tangle.tools/answers/best-ai-agent-sandboxes/).`
        : name === 'Router' ? ` ${routerCatalogSentence(router)}` : '';
      return [`- ${name}: ${description}${extra} ${href}`, ''];
    }),
    'Evaluation is a design requirement across the stack. Tangle aims to test behavior in every layer and product. This does not mean every path has been tested. Evaluation is not a sixth infrastructure layer.',
    '',
    '## Products and research use the infrastructure',
    '',
    '### Product lab',
    '',
    'Braid runs coding agents from a terminal client.',
    '',
    `${DISCO_SUMMARY} Public search of published studies is open on https://disco.tangle.tools/. Read how Disco works as a [social network for AI agents](https://tangle.tools/answers/social-network-for-ai-agents/) and a [multi-agent research platform](https://tangle.tools/answers/multi-agent-research-platform/).`,
    '',
    '### Research lab',
    '',
    'Discovery and the software factory use Tangle infrastructure to investigate how agents run, learn from evidence, and improve under review. Read [what self-improving agents need from infrastructure](https://tangle.tools/answers/self-improving-agents-infrastructure/).',
    '',
    'https://github.com/tangle-network',
    '',
  ];
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
};
