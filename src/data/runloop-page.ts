// What /compare/runloop/ says around its lists, once for the page and once for its Markdown copy.
import { CHECKED, GROUPS, NOTICE, SIZES, SIZES_SRC, plan } from './runloop-move.mjs';
import { fetchPlanLimits } from './plan-limits.mjs';
import { PLANS } from './plans.mjs';
import { hourLabel, hourlyPrice } from './sandbox-hour.mjs';
import { sandboxRates } from '../components/home/price';
import { mdCell } from './inline';
import { startNowMarkdown } from './start-now.mjs';
import before from './runloop-before.mts.txt?raw';
import beforePython from './runloop-before.py.txt?raw';
import after from '../../scripts/examples-typecheck/compare/from-runloop.mts?raw';
import afterPython from '../../scripts/examples-typecheck/compare/from-runloop.py?raw';

export const SCAN = 'curl -fsSO https://tangle.tools/compare/runloop/scan.mjs && node scan.mjs .';
export const TITLE = 'Runloop alternative: the calls to change, side by side';
export const DESCRIPTION = 'Runloop’s SDK stops with “Connection error.” because api.runloop.ai is gone. See what replaces the calls on Tangle, and run a script that lists the changes in your project.';
export const H1 = 'Runloop’s API is gone. Here is what to change.';
/** What one common machine cost there and costs here. */
export const priceLine = (page: Awaited<ReturnType<typeof runloopPage>>) => {
  const medium = page.sizes.find((size) => size.name === 'MEDIUM')!;
  return `Runloop’s medium machine, ${medium.was}, was ${medium.usd} an hour. The same size on Tangle is ${medium.price} on shared cores.`;
};
const day = new Date(CHECKED).toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' });

export const STATUS = [
  `We looked on ${day}. \`api.runloop.ai\`, the address Runloop’s SDKs call, no longer has a DNS record, so both stop with \`Connection error.\`, raised as \`APIConnectionError\`. In Node the cause reads \`getaddrinfo ENOTFOUND api.runloop.ai\`. The dashboard answers 503.`,
  `[Runloop’s notice](${NOTICE}) ended support on 13 November 2026. Devboxes and snapshots can’t be fetched through that address any more, so start from your repository and Dockerfile.`,
];
export const SCAN_TEXT = 'The script reads your project, lists the Runloop calls it finds by file and line, and prints what to write in place of each. It changes nothing and sends nothing. You need Node 20 or later. Add `--json` if an agent reads it.';
export const PROMPT = 'Read https://tangle.tools/compare/runloop.md. Run its script on this project and show me the list. Tell me first which parts I set up differently on Tangle. Then change one file, and wait for my yes before the rest.';
export const PLAN_TITLE = 'Set these up first';
export const PLAN_TEXT = 'These parts of a Runloop project are set up differently with Tangle. Settle the ones you use before you change any code.';
export const PROGRAMS = { ts: [before, after], py: [beforePython, afterPython] } as const;

export async function runloopLimits() {
  const limits = await fetchPlanLimits();
  const count = (index: number) => /^(\d+) snapshots/.exec(PLANS[index].features[1])?.[1];
  const [few, many] = [count(0), count(PLANS.length - 1)];
  if (!few || !many) throw new Error('plans.mjs no longer states snapshots per sandbox');
  return { memoryGB: Math.max(...limits.map((plan) => plan.memoryGB)), snapshots: `${few} to ${many}, depending on your plan` };
}

export async function runloopPage() {
  const rate = await sandboxRates();
  return {
    groups: GROUPS,
    plan: plan(await runloopLimits()),
    sizes: SIZES.map(({ name, was, usd, cpu, memoryGB, diskGB }) => ({
      name, was, usd: hourLabel(usd),
      now: `${cpu} CPU, ${memoryGB} GiB, ${diskGB} GiB disk`,
      price: hourLabel(hourlyPrice(rate, cpu, memoryGB, diskGB)),
    })),
    sizesSrc: SIZES_SRC,
  };
}

const fence = (language: string, code: string) => ['```' + language, code.trimEnd(), '```', ''];

export async function runloopMarkdown() {
  const page = await runloopPage();
  return [
    `# ${H1}`, '', 'Page: https://tangle.tools/compare/runloop/', '',
    ...[...STATUS, priceLine(page)].flatMap((text) => [text, '']),
    '## List the changes in your project', '', SCAN_TEXT, '', ...fence('bash', SCAN),
    `## ${PLAN_TITLE}`, '', PLAN_TEXT, '',
    ...page.plan.map(({ label, text }) => `- **${label}.** ${text}`), '',
    ...page.groups.flatMap((group) => [
      `## ${group.title}`, '',
      ...group.moves.flatMap(({ label, ts, py, note, docs }) => [
        `### ${label}`, '', ...(note ? [note, ''] : []),
        'Runloop, TypeScript:', '', ...fence('ts', ts[0]), 'Tangle, TypeScript:', '', ...fence('ts', ts[1]),
        'Runloop, Python:', '', ...fence('python', py[0]), 'Tangle, Python:', '', ...fence('python', py[1]),
        `Docs: ${docs}`, '',
      ]),
    ]),
    '## Sizes and prices', '',
    '| Runloop size | It was | Runloop an hour | On Tangle | Tangle an hour |', '|---|---|---|---|---|',
    ...page.sizes.map((s) => `| ${[`\`${s.name}\``, s.was, s.usd, s.now, s.price].map(mdCell).join(' | ')} |`), '',
    `Runloop’s prices are from [its size list](${page.sizesSrc}). Tangle’s are for shared cores, from [its price list](https://sandbox.tangle.tools/v1/pricing/sandboxes). See also [Tangle beside 14 other providers](https://tangle.tools/compare/ai-agent-sandbox-providers/).`, '',
    '## One whole program', '',
    ...fence('ts', after), ...fence('python', afterPython),
    startNowMarkdown('compare-runloop-md'),
  ].join('\n');
}
