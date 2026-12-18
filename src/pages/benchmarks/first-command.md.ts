import type { APIRoute } from 'astro';
import { estimateCommand, execute, script, setup } from '../../data/benchmarks/first-command';
import { RATE_CARD_URL } from '../../data/plans.mjs';
import record from '../../data/benchmarks/sandbox.json';

export const GET: APIRoute = () => {
  const first = record.headline.find(row => row.label === 'First command')!;
  const guide = `# Time your first Tangle Sandbox command

How long does it take to get a result from a new sandbox on **your** network? This check creates one Firecracker microVM
with 1 vCPU, 2 GiB of memory and 10 GB of disk. It runs the Linux command \`true\`, checks the exit code and deletes the
machine. No model call.

## Check the price before signing in

Use Node.js 22 or newer in a new, empty directory. [Read the script](${script}) before running it. These commands use
the [public rate card](${RATE_CARD_URL}). They need no account and create no resources.

\`\`\`sh
${estimateCommand}
\`\`\`

Show the owner the five-minute compute estimate. That covers the full lifetime limit. An ordinary run deletes the
sandbox much sooner. The estimate is separate from the amount added to a prepaid balance.

## Run once with permission

Use an approved Sandbox key in \`TANGLE_API_KEY\`. Never paste the key into chat or commit it. If the owner needs a key,
follow only the [key setup steps](${setup}). Request \`--products sandbox --budget-usd 1\`, wait for the owner to
approve, then check the product, budget and balance. Skip the setup guide’s sample run. If the balance is too low, stop
and send the owner to [billing](https://id.tangle.tools/app/billing). Resume here after funding.

After the owner approves a paid run, in the same directory:

\`\`\`sh
${execute}
\`\`\`

Report \`createMs\`, \`execMs\`, \`firstCommandMs\` and the deletion result. Timing starts just before the SDK creates
the machine and ends when the first command returns. It includes network time. Installation, the price check and cleanup
are outside the timer. If the command fails, report the error. If cleanup fails, check the printed sandbox ID before
doing anything else.

## Compare the result

[Sandbox benchmarks](https://tangle.tools/benchmarks/) measured a median of ${first.p50} ms across ${first.n} samples
through ${record.window.to.slice(0, 10)}. The tests run from a US client. Distance to the host affects your result.
Compare the total with the “First command” column. One run is a sample.
`;
  return new Response(guide, { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
};
