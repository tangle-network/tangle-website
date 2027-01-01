// The same worked example in the comparison, its Markdown and both llms files.
// The E2B rate sheet lists a two-vCPU price and a four-GiB price per second.
import { formatUsdCents, RATE_CARD_URL } from './plans.mjs';
import { STANDARD_MACHINE, hourlyPrice, rateLabel } from './sandbox-hour.mjs';

export const E2B_PRICING = 'https://e2b.dev/pricing';
export const E2B_CHECKED = '2026-12-24';
export const E2B_SAMPLE = 'https://docs.tangle.tools/sandbox/migrate-e2b#the-same-program-on-tangle';
export const E2B_HTTP = 'https://docs.tangle.tools/sandbox/migrate-e2b#call-the-e2b-compatible-rest-routes';
export const E2B_CPU_SECOND = 0.000014;
export const E2B_GIB_SECOND = 0.0000045;
/** @param {number} cpu @param {number} memoryGiB */
export function e2bHourly(cpu, memoryGiB) {
  return 3600 * (cpu * E2B_CPU_SECOND + memoryGiB * E2B_GIB_SECOND);
}
const hours = 100;
const sessions = 200;
const minutes = hours * 60 / sessions;

/**
 * @param {{cpuCoreHourUsd:number, memoryGBHourUsd:number, diskGBHourUsd:number, minChargeHourUsd:number}} rate
 * @param {number} firstTopup
 */
export function e2bBill(rate, firstTopup) {
  const usd = (n) => '$' + n.toFixed(2);
  const { cpu, memoryGB, diskGB } = STANDARD_MACHINE;
  const price = hours * hourlyPrice(rate, cpu, memoryGB, diskGB);
  const hobby = hours * e2bHourly(cpu, memoryGB);
  if (![price, hobby, firstTopup].every(n => Number.isFinite(n) && n > 0)) throw new Error('Incomplete rates for the E2B example');
  // What the first top-up buys of these hours, rounded down so the number stays true.
  const covered = Math.floor(firstTopup / (price / hours));
  const first = formatUsdCents(Math.round(firstTopup * 100));
  const credits = covered >= hours ? `Your first ${first} covers all ${hours} hours.` : `Your first ${first} covers ${covered} of these hours.`;
  const workload = `${sessions} consecutive ${minutes}-minute sessions, one sandbox at a time.`;
  const terms = 'Compute only: model calls and plan fees are billed apart.';
  const tangleMath = `Each hour costs ${cpu} × ${rateLabel(rate.cpuCoreHourUsd)} for CPU, ${memoryGB} × ${rateLabel(rate.memoryGBHourUsd)} for memory and ${diskGB} × ${rateLabel(rate.diskGBHourUsd)} for disk. The minimum is ${usd(rate.minChargeHourUsd)} per hour, prorated by the second.`;
  // Name each E2B rate's unit and the machine it is multiplied by: "E2B bills $0.000028 for CPU" read as E2B's own rate.
  // The source is named, not linked: outside a table row that states a price, comparison pages never link a rival's pricing page (check-comparison-copy.test.mjs).
  const perSecond = (n) => '$' + Number(n.toFixed(7));
  const e2bMath = `E2B's published rates (${E2B_PRICING.replace(/^https:\/\//, '')}) are ${perSecond(E2B_CPU_SECOND)} per vCPU and ${perSecond(E2B_GIB_SECOND)} per GiB of memory each second. For ${cpu} vCPU and ${memoryGB} GiB, that is ${perSecond(cpu * E2B_CPU_SECOND)} for CPU and ${perSecond(memoryGB * E2B_GIB_SECOND)} for memory each second, or ${usd(hobby)} for ${hours} hours.`;
  const machine = `${cpu} shared vCPU, ${memoryGB} GiB memory, ${diskGB} GiB disk`;
  const diskNote = 'E2B Hobby includes 10 GiB of disk, 25 GiB on request. Rates are before its one-time $100 credit.';
  const lead = `${hours} sandbox hours cost ${usd(price)} on Tangle with ${machine}.`;
  const shapes = `For the same CPU and memory, E2B charges ${usd(hobby)}. ${diskNote}`;
  return {
    price: usd(price), hobby: usd(hobby), machine, diskNote,
    lead, credits, workload, terms, shapes, tangleMath, e2bMath,
    summary: `${lead} ${workload} ${shapes} ${credits} ${terms} Rates checked ${E2B_CHECKED}.`,
  };
}

/** @param {ReturnType<typeof e2bBill>} bill */
export function e2bMarkdown(bill) {
  return [
    '## Tangle vs E2B for coding agents',
    '',
    bill.lead,
    '',
    '[Switch from E2B to Tangle](https://tangle.tools/compare/e2b/) to run Claude Code, Codex, OpenCode or Pi with the same API. Set `maxSpendUsd` to cap compute and Router calls together for one sandbox.',
    '',
    bill.workload + ' ' + bill.terms,
    '',
    '| Plan | Machine | 100 hours |',
    '| --- | --- | ---: |',
    `| [Tangle Pay as you go](${RATE_CARD_URL}) | ${bill.machine} | ${bill.price} |`,
    `| [E2B Hobby](https://tangle.tools/pricing/#compare) | ${STANDARD_MACHINE.cpu} vCPU, ${STANDARD_MACHINE.memoryGB} GiB memory | ${bill.hobby} CPU and memory only |`,
    '',
    `${bill.diskNote} Rates checked ${E2B_CHECKED}.`,
    '',
    bill.credits,
    '',
    bill.tangleMath,
    '',
    bill.e2bMath,
    '',
    '### E2B MCP server alternative',
    '',
    '[Tangle Sandbox MCP](https://tangle.tools/compare/e2b/#mcp) gives your agent a shell and files it can reuse across calls. Start the server over stdio with `npx -y @tangle-network/agent-provider-tangle`. Supply a funded account’s `TANGLE_API_KEY` through the client environment. [Configure Claude Code, Cursor or Codex](https://tangle.tools/compare/mcp/#setup).',
    '',
    '### SDK and HTTP',
    '',
    `[Run the TypeScript migration example](${E2B_SAMPLE}) with a funded account. Port SDK file and command calls. HTTP clients can use [the supported REST routes](${E2B_HTTP}).`,
    '',
  ];
}
