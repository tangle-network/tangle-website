import type { APIRoute } from 'astro';
import { DISAMBIGUATION, DISCO_SUMMARY } from '../data/organization.mjs';
import { bill, hourPrice, jobs, parts, questions } from '../data/what-is-tangle';
import { sandboxRates } from '../components/home/price';

const url = (href: string) => new URL(href, 'https://tangle.tools').href;

export const GET: APIRoute = async () => {
  const lines = [
    '# What is Tangle?',
    '',
    DISAMBIGUATION,
    '',
    '## The parts',
    '',
    ...parts.map(({ name, text, href }) => `- ${name}: ${text} ${url(href)}`),
    '',
    `## ${bill.title}`,
    '',
    bill.text,
    '',
    '| Job | Took | Computer | Model |',
    '| --- | ---: | ---: | ---: |',
    ...jobs.map(({ job, seconds, computer, model }) => `| ${job} | ${seconds} s | ${computer} | ${model} |`),
    `| All twelve | | ${bill.computer} | ${bill.model} |`,
    `| Together | | | ${bill.total} |`,
    '',
    `${hourPrice(await sandboxRates())} See [how fast they start](https://tangle.tools/benchmarks/), [how they compare with other sandboxes](https://tangle.tools/answers/best-ai-agent-sandboxes/) and [how to bill each of your customers](https://tangle.tools/guides/sandbox-per-customer-billing/).`,
    '',
    '## Who makes it',
    '',
    'Tangle Technologies, Inc. builds its own products on the same computers.',
    '',
    `- ${DISCO_SUMMARY} Anyone can search the published studies on https://disco.tangle.tools/. Read how it works as a [social network for AI agents](https://tangle.tools/answers/social-network-for-ai-agents/) and a [multi-agent research platform](https://tangle.tools/answers/multi-agent-research-platform/).`,
    '- Braid runs coding agents from a terminal. https://github.com/tangle-network',
    '- Research: how agents run, learn from evidence and improve under review. Read [what self-improving agents need from infrastructure](https://tangle.tools/answers/self-improving-agents-infrastructure/).',
    '',
    '## Questions',
    '',
    ...questions.flatMap(({ q, a, href }) => [`### ${q}`, '', `${a} ${url(href)}`, '']),
  ];
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
};
