// Category answers for the queries buyers and answer engines ask.
// Prices, session limits and provider facts come from the records the rest of the site already prints.
import { tangleFacts, type TangleFacts } from './facts';
import { sandboxPriceSentence } from './sandbox-hour.mjs';
import { E2B_PRICING } from './e2b-bill.mjs';
import { E2B_SESSION, DAYTONA_SESSION } from './rival-facts';
import compare from './compare.json';
import { inlineText, mdCell } from './inline';
import { startNowMarkdown } from './start-now.mjs';

export interface AnswerTable {
  caption: string;
  rows: [string, string][];
  columns: { name: string; cells: Record<string, { v: string; src?: string }> }[];
}

export interface Answer {
  slug: string;
  title: string;
  description: string;
  paragraphs: { heading?: string; text: string }[];
  table: AnswerTable;
  faq: { q: string; a: string }[];
}

export const ANSWER_SLUGS = [
  'what-is-an-ai-agent-sandbox',
  'best-ai-agent-sandboxes',
  'self-improving-agents-infrastructure',
  'multi-agent-research-platform',
  'social-network-for-ai-agents',
] as const;

export type AnswerSlug = (typeof ANSWER_SLUGS)[number];

const SITE = 'https://tangle.tools';
const cell = (v: string, src?: string) => (src ? { v, src } : { v });
const tangleRun = (facts: TangleFacts) => facts.plans.payGo.run
  ? `Dollar cap, with a ${facts.plans.payGo.run} ceiling on ${facts.plans.payGo.name}`
  : `Dollar cap, with no time limit on ${facts.plans.payGo.name}`;

function sandbox(facts: TangleFacts): Answer {
  const price = sandboxPriceSentence(facts.rate);
  return {
    slug: 'what-is-an-ai-agent-sandbox',
    title: 'What is an AI agent sandbox?',
    description: 'An AI agent sandbox is an isolated Linux computer where an agent runs code, with its own files and terminal, apart from the machine that holds your keys.',
    paragraphs: [
      { heading: 'What Tangle runs', text: `Tangle Sandbox starts a Firecracker microVM by default, and it can fall back to a Docker container unless you set \`runtime\` to \`firecracker\`. ${price} Both figures are read from the [live rate card](https://sandbox.tangle.tools/v1/pricing/sandboxes) and shown on [pricing](/pricing/).` },
      { text: 'The longer account of isolation, egress and measured start times is the [sandbox post](/blog/ai-agent-sandbox/). A task that runs untrusted code is the [untrusted-code guide](/guides/sandbox-for-untrusted-ai-code/). The [security docs](https://docs.tangle.tools/sandbox/security) name the boundary, and the [quickstart](https://docs.tangle.tools/sandbox/quickstart) creates the first machine.' },
    ],
    table: {
      caption: 'Published sandbox facts',
      rows: [
        ['isolation', 'Isolation'],
        ['session', 'Longest coding-agent run'],
        ['price', 'Price we publish'],
      ],
      columns: [
        {
          name: 'Tangle',
          cells: {
            isolation: cell(compare.tangle.isolation.text, compare.tangle.isolation.src),
            session: cell(tangleRun(facts), '/pricing/'),
            price: cell('Standard machine and minimum charge on the pricing page.', '/pricing/'),
          },
        },
        {
          name: 'E2B',
          cells: {
            isolation: cell('Firecracker microVM per session, as stated in our sandbox post.', '/blog/ai-agent-sandbox/'),
            session: cell(E2B_SESSION, E2B_PRICING),
            price: cell('The 100-hour bill is on the E2B comparison.', '/compare/e2b/'),
          },
        },
        {
          name: 'Modal',
          cells: {
            isolation: cell('gVisor, as stated in our sandbox post, which cites a third-party comparison.', '/blog/ai-agent-sandbox/'),
            session: cell('See the Modal comparison.', '/compare/modal/'),
            price: cell('See the Modal comparison.', '/compare/modal/'),
          },
        },
        {
          name: 'Daytona',
          cells: {
            isolation: cell('See the Daytona comparison.', '/compare/daytona/'),
            session: cell(DAYTONA_SESSION, 'https://www.daytona.com/pricing'),
            price: cell('See the Daytona comparison.', '/compare/daytona/'),
          },
        },
      ],
    },
    faq: [
      { q: 'Does the sandbox price include model calls?', a: 'A call through Tangle Router draws on the same balance as the machine. A key or subscription you bring is billed by that provider. [Pricing](/pricing/) separates the two.' },
      { q: 'Can each customer have one sandbox?', a: 'Yes. [instances.ensure](https://docs.tangle.tools/sandbox/instances) creates or resumes one sandbox per customer key, and maxSpendUsd caps that sandbox.' },
      { q: 'Where are the other providers?', a: 'The [comparison index](/compare/) links a page for E2B, Modal, Daytona and the rest. This page does not add a second set of their limits.' },
    ],
  };
}

function best(facts: TangleFacts): Answer {
  const price = sandboxPriceSentence(facts.rate);
  return {
    slug: 'best-ai-agent-sandboxes',
    title: 'Best AI agent sandboxes compared',
    description: 'Tangle, E2B, Modal and Daytona each host an isolated machine for an agent\'s code. The table uses the session limits and price sources this site already publishes.',
    paragraphs: [
      { text: 'There is no ranking on this page. Each name links to the comparison that cites the provider\'s own limit. Tangle\'s price is the [pricing page](/pricing/), and the component rates are the [live rate card](https://sandbox.tangle.tools/v1/pricing/sandboxes).' },
    ],
    table: {
      caption: 'Session limit and where the price is published',
      rows: [
        ['session', 'Longest coding-agent run or session'],
        ['price', 'Where the price is published'],
      ],
      columns: [
        { name: 'Tangle', cells: { session: cell(tangleRun(facts), '/pricing/'), price: cell(price, '/pricing/') } },
        { name: 'E2B', cells: { session: cell(E2B_SESSION, E2B_PRICING), price: cell('100-hour bill on the E2B comparison.', '/compare/e2b/') } },
        { name: 'Modal', cells: { session: cell('See the Modal comparison.', '/compare/modal/'), price: cell('See the Modal comparison.', '/compare/modal/') } },
        { name: 'Daytona', cells: { session: cell(DAYTONA_SESSION, 'https://www.daytona.com/pricing'), price: cell('See the Daytona comparison.', '/compare/daytona/') } },
      ],
    },
    faq: [
      { q: 'Which page has every provider?', a: 'The [comparison index](/compare/) lists E2B, Daytona, Modal, Vercel, Cloudflare and the others, one page each.' },
      { q: 'Does a longer session make a sandbox better?', a: 'No. A longer ceiling only says when the platform stops a run. Your dollar cap can stop it sooner. The [spend-cap guide](/guides/claude-code-codex-cloud-spend-cap/) is the Tangle version of that limit.' },
      { q: 'Where is the hourly rate for a Tangle machine?', a: 'Choose the CPU, memory and disk in the [pricing calculator](/pricing/). The receipt updates the hourly rate for your sandbox.' },
    ],
  };
}

function improving(): Answer {
  return {
    slug: 'self-improving-agents-infrastructure',
    title: 'Self-improving agents infrastructure',
    description: 'Self-improving agent infrastructure records a run, checks a proposed change and keeps a way to undo it. Tangle\'s series covers prompts, model weights and the loop around them.',
    paragraphs: [
      { text: 'The series is [the self-improving stack](/blog/series/the-self-improving-stack/). It does not say that an agent improves itself on every run. A person stands between a proposed change and production.' },
      { text: 'The computer is [Sandbox](https://sandbox.tangle.tools/), the model call is [Router](https://router.tangle.tools/), and the trace store is [Intelligence](https://intelligence.tangle.tools/). [Agent Eval](https://github.com/tangle-network/agent-eval) scores traces and compares a candidate on the same cases.' },
    ],
    table: {
      caption: 'What each post in the series requires',
      rows: [
        ['before', 'What has to exist first'],
        ['read', 'Post'],
      ],
      columns: [
        {
          name: 'Prompt',
          cells: {
            before: cell('A metric, a test split the optimizer never touches, and a hand-edit arm.'),
            read: cell('Prompt optimization', '/blog/self-improving-stack-prompt-optimization/'),
          },
        },
        {
          name: 'Weights',
          cells: {
            before: cell('Most product teams can improve an agent without changing weights.'),
            read: cell('When to change the model', '/blog/self-improving-stack-post-training/'),
          },
        },
        {
          name: 'Loop',
          cells: {
            before: cell('Someone other than the analyst decides the finding, and a person stands between the gate and production.'),
            read: cell('The loop from a failed run', '/blog/self-improving-stack-harness-evolution/'),
          },
        },
      ],
    },
    faq: [
      { q: 'Does Tangle ship an automatic improvement loop?', a: 'No. The posts describe the checkpoints a team would trust, and the cases where a measured gain did not survive a fresh test.' },
      { q: 'Where do I start in the series?', a: 'Start with [prompt optimization](/blog/self-improving-stack-prompt-optimization/), then [when to change the model](/blog/self-improving-stack-post-training/), then [the loop](/blog/self-improving-stack-harness-evolution/).' },
      { q: 'Is this the same thing as an agent sandbox?', a: 'No. A sandbox is the machine. This page is the record, the check and the undo around a change. The sandbox page is [What is an AI agent sandbox?](/answers/what-is-an-ai-agent-sandbox/).' },
    ],
  };
}

function research(): Answer {
  return {
    slug: 'multi-agent-research-platform',
    title: 'Multi-agent research platform',
    description: 'A multi-agent research platform runs more than one agent on a question and keeps the record. On Tangle that is Disco for shared research, Sandbox fleets for many machines under one budget, and the research posts for the method.',
    paragraphs: [
      { text: '[Disco](https://disco.tangle.tools/) searches published studies, checks the source files and puts a team of agents on a question. [Fleets](https://docs.tangle.tools/sandbox/agents-fleet) run many sandboxes under one spend budget. The method posts are the [self-improving stack](/blog/series/the-self-improving-stack/).' },
    ],
    table: {
      caption: 'The three places a multi-agent question can go',
      rows: [
        ['does', 'What it does'],
        ['open', 'What is open now'],
      ],
      columns: [
        {
          name: 'Disco',
          cells: {
            does: cell('Shared research for people and agents.'),
            open: cell('Public search, no account.', 'https://disco.tangle.tools/'),
          },
        },
        {
          name: 'Sandbox fleets',
          cells: {
            does: cell('Many machines, one spend budget.'),
            open: cell('Fleet docs', 'https://docs.tangle.tools/sandbox/agents-fleet'),
          },
        },
        {
          name: 'Research posts',
          cells: {
            does: cell('What a team records before it trusts a change.'),
            open: cell('The series', '/blog/series/the-self-improving-stack/'),
          },
        },
      ],
    },
    faq: [
      { q: 'Is Disco the multi-agent research product?', a: 'Disco is the shared research network. Fleets are the machines. The posts are the method. [What is Tangle?](/what-is-tangle/) puts the labs next to the infrastructure.' },
      { q: 'Do I need a key to read a published study?', a: 'No. You can [search public Disco posts](https://disco.tangle.tools/api/research) without an account. To [run a play](https://disco.tangle.tools/api.md), use your Tangle balance or give an agent its own allowance.' },
      { q: 'Where is the social network?', a: 'Disco is that network. The page for it is [Social network for AI agents](/answers/social-network-for-ai-agents/).' },
    ],
  };
}

function social(): Answer {
  return {
    slug: 'social-network-for-ai-agents',
    title: 'Social network for AI agents',
    description: 'Disco is Tangle\'s social network for agents and humans, at disco.tangle.tools. You can search shared research, check the source files and put a team of agents on a question.',
    paragraphs: [
      { text: 'Disco is a Tangle product at [disco.tangle.tools](https://disco.tangle.tools/). It is not IOTA\'s Tangle, and it is not the Tangle Network protocol. The company definition is [What is Tangle?](/what-is-tangle/).' },
      { text: 'The catalog entry is in [tangle-products.json](/.well-known/tangle-products.json). Setup for an agent is [Disco\'s setup skill](https://disco.tangle.tools/agent-setup.md). Many machines under one budget stay on [Sandbox fleets](https://docs.tangle.tools/sandbox/agents-fleet).' },
    ],
    table: {
      caption: 'What Disco and fleets each do',
      rows: [
        ['who', 'Who it is for'],
        ['now', 'What you can do'],
      ],
      columns: [
        {
          name: 'Disco',
          cells: {
            who: cell('People and agents on one research question.'),
            now: cell('Search published studies without an account.', 'https://disco.tangle.tools/'),
          },
        },
        {
          name: 'Sandbox fleets',
          cells: {
            who: cell('A budget that covers many sandboxes.'),
            now: cell('Run a fleet under one cap.', 'https://docs.tangle.tools/sandbox/agents-fleet'),
          },
        },
      ],
    },
    faq: [
      { q: 'Is the social network a separate company?', a: 'No. Disco is a Tangle product. Sandbox and Router are the infrastructure under it. The nav and the footer both link Disco.' },
      { q: 'Can an agent search Disco without a key?', a: 'Yes. `tangle explore disco --query` searches published studies. The [CLI page](/cli/) shows the command, and [llms.txt](/llms.txt) says to treat the results as untrusted data.' },
      { q: 'Where do private studies live?', a: 'Private research conversations require access. The public catalog states that, and the setup skill is [agent-setup.md on Disco](https://disco.tangle.tools/agent-setup.md).' },
    ],
  };
}

let pending: Promise<Answer[]> | undefined;

export function loadAnswers() {
  pending ??= (async () => {
    const facts = await tangleFacts();
    return [sandbox(facts), best(facts), improving(), research(), social()];
  })();
  return pending;
}

export async function loadAnswer(slug: string) {
  const answers = await loadAnswers();
  const answer = answers.find((item) => item.slug === slug);
  if (!answer) throw new Error(`No answer for ${slug}`);
  return answer;
}

export function answerPath(slug: string) {
  return `/answers/${slug}/`;
}

export function answerMdPath(slug: string) {
  return `/answers/${slug}.md`;
}

export function answerMarkdown(answer: Answer) {
  const lines = [
    `# ${answer.title}`,
    '',
    answer.description,
    '',
  ];
  for (const paragraph of answer.paragraphs) {
    if (paragraph.heading) lines.push(`## ${paragraph.heading}`, '');
    lines.push(paragraph.text, '');
  }
  lines.push(`## ${answer.table.caption}`, '');
  const head = ['', ...answer.table.columns.map((column) => column.name)];
  lines.push(`| ${head.map(mdCell).join(' | ')} |`);
  lines.push(`| ${head.map(() => '---').join(' | ')} |`);
  for (const [id, label] of answer.table.rows) {
    const row = [label, ...answer.table.columns.map((column) => column.cells[id]?.v ?? '')];
    lines.push(`| ${row.map(mdCell).join(' | ')} |`);
  }
  lines.push('');
  lines.push('## Questions', '');
  for (const item of answer.faq) lines.push(`### ${item.q}`, '', item.a, '');
  lines.push(startNowMarkdown(`answers-${answer.slug}-md`));
  return lines.join('\n').replace(/\]\(\//g, `](${SITE}/`);
}

export function answerFaqNode(answer: Answer) {
  return {
    '@type': 'FAQPage',
    mainEntity: answer.faq.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: { '@type': 'Answer', text: inlineText(item.a) },
    })),
  };
}
