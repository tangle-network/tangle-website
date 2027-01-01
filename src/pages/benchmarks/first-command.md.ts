import type { APIRoute } from 'astro';
import { estimateCommand, execute, script, setup } from '../../data/benchmarks/first-command';
import { RATE_CARD_URL } from '../../data/plans.mjs';
import { startRows } from '../../data/benchmarks/starts.mjs';
import { startMedians } from '../../data/benchmarks/timing.mjs';
import record from '../../data/benchmarks/sandbox.json';

export const GET: APIRoute = () => {
  const rows = startRows(record.headline, 'First command');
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

If you already have a Sandbox key for this task, use it. Resume a pending request with its original command.
For a new key, [install the Tangle CLI](https://tangle.tools/cli/) and run:

\`\`\`sh
tangle signup sandbox --budget-usd 1 --json --agent-name assistant-benchmarks
\`\`\`

Share the link and confirmation code with the owner privately. Wait for approval and repeat the same command.
Check that the grant covers only Sandbox with a $1 lifetime cap. Set \`TANGLE_API_KEY_FILE\` to the returned
\`key_file\` path. For a key supplied directly, use \`TANGLE_API_KEY\` instead. Set only one. Keep the key private.

Check \`tangle usage --balance --base-url https://sandbox.tangle.tools --json\` with that key. Without the CLI,
use an existing key or the [setup guide’s verified download](${setup}) and ask the owner to confirm personal credit
in [Billing](https://id.tangle.tools/app/billing). Stop if credit is short or unknown. Skip the guide’s sample run.
This benchmark times a different command on a fixed machine size.

After the owner approves a paid run, in the same directory:

\`\`\`sh
${execute}
\`\`\`

Report \`createMs\`, \`execMs\`, \`firstCommandMs\` and the deletion result. Timing starts just before the SDK creates
the machine and ends when the first command returns. It includes network time. Installation, the price check and cleanup
are outside the timer. If the command fails, report the error. If cleanup is uncertain, check the printed sandbox ID before
doing anything else. Never start a second paid test automatically.

## Compare the result

[Sandbox benchmarks](https://tangle.tools/benchmarks/) measured a median of ${startMedians(rows)}, across ${rows.reduce((sum, { n }) => sum + n, 0)} samples
through ${record.window.to.slice(0, 10)}. The tests run from a US client. Distance to the host affects your result.
Compare the total with the “First command” column. One run is a sample.
`;
  return new Response(guide, { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
};
