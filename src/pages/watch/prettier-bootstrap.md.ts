import type { APIRoute } from 'astro';
import { at } from '../../components/watch/run-time';
import { MODEL_BILLING, hourlyPrice, sandboxRates } from '../../components/home/price';
import { firstTopupSentence } from '../../data/plans.mjs';
import { FIRST_TOPUP_MIN_USD } from '../../data/first-topup.mjs';
import { prettierJob as watch } from '../../data/watch';

// The same recorded job as plain text, for readers and agents that do not run the page.
export const GET: APIRoute = async ({ site }) => {
  const { run, steps, tests, snippets, agent, late, gap, before, after } = watch;
  const { computer, model } = run.bill;
  const url = (path: string) => new URL(path, site).href;
  const today = hourlyPrice(await sandboxRates(), run.sandbox.cpuCores, run.sandbox.memoryGB, run.sandbox.diskGB);
  return new Response([
    `# ${watch.title}`, '',
    `${agent.name} ${run.agent.version} with ${run.agent.model.name}, on a Tangle sandbox with ${run.sandbox.cpuCores} processors, ${run.sandbox.memoryGB} GB of memory and ${run.sandbox.diskGB} GB of disk. Recorded ${run.recordedAt.slice(0, 10)}. The run lasted ${at(run.ms)}.`, '',
    '## The message', '', `> ${run.task.text}`, '',
    `The repository was ${run.task.repo.url} at commit ${run.task.repo.ref}.`, '',
    '## The bug', '', ...snippets.flatMap(({ name, source }) => [`${name}:`, '', '```scss', source, '```', '']),
    '## The run', '', ...steps.map(({ atMs, title, detail, log }) => `- ${at(atMs)} ${title}. ${detail}${log.result ? ` Printed: \`${log.result}\`` : ''}`), '',
    `The new test: ${tests.filter((span) => span.state !== 'none').map((span) => `${span.state} from ${at(span.atMs)}`).join(', ')}.`, '',
    `The recorded screen runs 5 to 20 seconds behind the agent, up to a minute from ${at(late[0].from)} to ${at(late[0].to)} and up to 4 minutes from ${at(late[1].from)}. It is missing from ${at(gap.from)} to ${at(gap.to)}, because our connection to it dropped. The agent kept working. After ${at(gap.to)} the screen was saved inside the sandbox, once a second. The times below come from the agent's own log.`, '',
    '## Every command', '', ...run.events.filter((event) => event.kind === 'call').map((event) => {
      const lines = (event.label ?? '').trim().split('\n');
      const took = Math.round((event.durationMs ?? 0) / 1000);
      return `    ${at(event.atMs)}  ${lines[0]}${lines.length > 1 ? ` (and ${lines.length - 1} more lines)` : ''}${took ? `  [${took} s]` : ''}`;
    }), '',
    '## The result', '',
    `All of Prettier's tests: ${before.passed} passed and ${before.failed} failed before the fix, ${after.passed} passed and ${after.failed} failed after it.`, '',
    'Still wrong:', '', ...watch.stillWrong.map((line) => `- ${line}`), '',
    'A second agent checked the fix on a clean computer. No person has reviewed it, and it has not been sent to Prettier. This was the second run. We rejected the first one, and its record is below.', '',
    '## The fix', '', '```diff', run.patch.trimEnd(), '```', '',
    '## The bill', '',
    ...computer.lines.map((line) => `- ${line.label}: $${line.usd.toFixed(4)}`),
    `- Computer, in all: $${computer.publicUsd.toFixed(4)} for ${computer.billedSeconds.toFixed(0)} billed seconds at the public price when it ran, $${computer.publicUsdPerHour.toFixed(4)} an hour`,
    `- Model: Tangle charged nothing. It ran on a ${run.agent.plan} we already pay for. That plan is not free, and Tangle has no public price for this model. It read ${run.usage.input} new tokens and ${run.usage.cacheRead} repeated ones, and wrote ${run.usage.output + run.usage.reasoning}.`,
    `- The first recording, which we rejected, took ${watch.rejected.minutes} minutes and cost $${watch.rejected.usd.toFixed(4)}. Before either, a different agent rehearsed the job with an earlier message.`, '',
    '## Start your own', '',
    `${firstTopupSentence(FIRST_TOPUP_MIN_USD)}. A computer like this one costs $${today.toFixed(4)} an hour. ${watch.sameToday(today)} ${MODEL_BILLING}`, '',
    'Create an account: https://sandbox.tangle.tools/login?mode=signup', '',
    'The message we sent, with the line that fetches the code:', '', `> ${watch.message}`, '',
    '## The evidence', '',
    ...['run.json', 'terminal.cast', 'fix.patch', 'check.log', 'tests-before.log', 'tests-after.log', 'rejected-run-1.json'].map((file) => `- ${url(`${watch.files}${file}`)}`), '',
    `Page: ${watch.page}`, '',
  ].join('\n'), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
};
