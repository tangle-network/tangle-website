// The same worked example in the comparison, its Markdown and both llms files.
// The E2B rate sheet lists a two-vCPU price and a four-GiB price per second.
import { formatUsdCents, RATE_CARD_URL } from './plans.mjs';
import { hourlyPrice } from './sandbox-hour.mjs';

export const E2B_PRICING = 'https://e2b.dev/pricing';
export const E2B_CHECKED = '2026-12-18';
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
  const price = hours * hourlyPrice(rate, 2, 4, 2);
  const larger = hours * hourlyPrice(rate, 2, 4, 10);
  const hobby = hours * e2bHourly(2, 4);
  if (![price, larger, hobby, firstTopup].every(n => Number.isFinite(n) && n > 0)) throw new Error('Incomplete rates for the E2B example');
  // What the first top-up buys of these hours, rounded down so the number stays true.
  const covered = Math.floor(firstTopup / (price / hours));
  const first = formatUsdCents(Math.round(firstTopup * 100));
  const credits = covered >= hours ? `Your first ${first} covers all ${hours} hours.` : `Your first ${first} covers ${covered} of these hours.`;
  const workload = `${sessions} consecutive ${minutes}-minute sessions, one sandbox at a time.`;
  const terms = 'Compute only: model calls and plan fees are billed apart.';
  const ratio = ` E2B charges ${Math.floor(hobby / price * 10) / 10} times as much.`;
  const tangleMath = `Tangle adds 2 × $${rate.cpuCoreHourUsd.toFixed(6)} for CPU, 4 × $${rate.memoryGBHourUsd.toFixed(6)} for memory and 2 × $${rate.diskGBHourUsd.toFixed(6)} for disk per hour. It bills by the second with a prorated ${usd(rate.minChargeHourUsd)} hourly floor. We use unrounded rates for all ${hours} hours.`;
  const e2bMath = `E2B bills $${(2 * E2B_CPU_SECOND).toFixed(6)} for CPU plus $${(4 * E2B_GIB_SECOND).toFixed(6)} for memory per second. Multiply by ${(hours * 3600).toLocaleString('en-US')} seconds to get ${usd(hobby)}.`;
  const lead = `${hours} sandbox hours cost ${usd(price)} on Tangle and ${usd(hobby)} on E2B.`;
  const shapes = `Tangle uses 2 shared cores, 4 GB of memory and 2 GB of disk. With 10 GB of disk it costs ${usd(larger)}. E2B Hobby uses 2 vCPU and 4 GiB of memory with 10 GiB of disk included.`;
  return {
    price: usd(price), larger: usd(larger), hobby: usd(hobby),
    lead, ratio, credits, workload, terms, shapes, tangleMath, e2bMath,
    summary: `${lead} ${workload} ${shapes} ${credits} ${terms} Rates checked ${E2B_CHECKED}.`,
  };
}

/** @param {ReturnType<typeof e2bBill>} bill */
export function e2bMarkdown(bill) {
  return [
    '## Tangle vs E2B for coding agents',
    '',
    bill.lead + bill.ratio,
    '',
    '[Switch from E2B to Tangle](https://tangle.tools/compare/e2b/) to run Claude Code, Codex, OpenCode or Pi with the same API. Set `maxSpendUsd` to cap compute and Router calls together for one sandbox.',
    '',
    bill.workload + ' ' + bill.terms,
    '',
    '| Plan | Machine | 100 hours |',
    '| --- | --- | ---: |',
    `| [Tangle Pay as you go](${RATE_CARD_URL}) | 2 shared cores, 4 GB memory, 2 GB disk | ${bill.price} |`,
    `| E2B Hobby | 2 vCPU, 4 GiB memory, 10 GiB disk included | ${bill.hobby} |`,
    '',
    `Tangle with 10 GB of disk costs ${bill.larger}. Rates checked ${E2B_CHECKED}.`,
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
