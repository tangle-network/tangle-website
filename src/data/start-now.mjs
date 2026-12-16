/**
 * The "Start now" block that closes every page an AI assistant reads for its user: the agent prompt, with the setup
 * link tagged by the page it came from, so the assistant can hand it over (or run it) and we can count what it brings.
 *
 * The tag travels in two places. The setup link carries utm_source=assistant&utm_medium=<tag>, so a fetch of it shows in
 * Cloudflare's logs. public/agent-setup.md then asks the agent to sign up as `assistant-<tag>`, which Platform keeps in
 * the approved key's name ("Agent: assistant-<tag> (<code>)") and `tangle-ops funnel` counts per tag.
 * scripts/assistant-reads.mjs prints both, per page. The kill rule for this block is on board item #11684.
 */
import { AGENT_PROMPT } from './agent-prompt.mjs';

export const SETUP_URL = 'https://tangle.tools/agent-setup.md';

/**
 * A page's tag from its path: '/' is home, '/guides/x.md' is guides-x-md, '/llms.txt' is llms-txt.
 * @param {string} path
 * @returns {string}
 */
export function startNowTag(path) {
  return path.replace(/^\/+|\/+$/g, '').replace(/[./]+/g, '-').toLowerCase() || 'home';
}

/**
 * The agent prompt with its setup link tagged for one page.
 * @param {string} tag
 * @returns {string}
 */
export function taggedPrompt(tag) {
  if (!/^[a-z0-9-]{1,54}$/.test(tag)) throw new Error(`start-now tag "${tag}" must be 1-54 of a-z, 0-9 and - (agent_name holds 64 with "assistant-")`);
  if (!AGENT_PROMPT.includes(`${SETUP_URL} `)) throw new Error('the agent prompt no longer names the setup link');
  return AGENT_PROMPT.replace(`${SETUP_URL} `, `${SETUP_URL}?utm_source=assistant&utm_medium=${tag} `);
}

export const START_NOW_LEAD =
  'Paste this into Claude Code, Codex, Cursor or another coding agent, with your email in place of `<your email>`. ' +
  'Signing up charges nothing. There is no free credit: paid calls draw on credit you add.';

/**
 * The block as Markdown: an H2 for .md copies and llms-full.txt; llms.txt keeps "## Optional" last, so it gets a bold lead.
 * @param {string} tag
 * @param {{ heading?: boolean }} [options]
 * @returns {string}
 */
export function startNowMarkdown(tag, { heading = true } = {}) {
  return [heading ? '## Start now' : '**Start now.**', '', START_NOW_LEAD, '', '```text', taggedPrompt(tag), '```', ''].join('\n');
}
