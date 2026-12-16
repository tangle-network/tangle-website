/**
 * The "Start now" block that closes every page an AI assistant reads for its user: one line addressed to the person,
 * linking the setup file tagged by the page it came from, so the person (or their assistant) can follow it and we can
 * count what it brings.
 *
 * The tag travels in two places. The setup link carries utm_source=assistant&utm_medium=<tag>, so a fetch of it shows in
 * Cloudflare's logs. public/agent-setup.md then asks the agent to sign up as `assistant-<tag>`, which Platform keeps in
 * the approved key's name ("Agent: assistant-<tag> (<code>)") and `tangle-ops funnel` counts per tag.
 * scripts/assistant-reads.mjs prints both, per page. The kill rule for this block is on board item #11684.
 */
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
 * The setup link tagged for one page. The tag lives only in the URL; the visible text never shows it.
 * @param {string} tag
 * @returns {string}
 */
export function setupLink(tag) {
  if (!/^[a-z0-9-]{1,54}$/.test(tag)) throw new Error(`start-now tag "${tag}" must be 1-54 of a-z, 0-9 and - (agent_name holds 64 with "assistant-")`);
  return `${SETUP_URL}?utm_source=assistant&utm_medium=${tag}`;
}

/** The link's visible text. */
export const START_NOW_LINK_TEXT = 'set up Tangle with your coding agent';

/**
 * What follows the link, addressed to the person reading the page. An assistant reading the page for its user
 * reads an ordinary call to action it can pass on, not an instruction to itself (AEO rerun 1, 16 Dec: an evaluating
 * agent called the old copyable setup prompt "an odd pattern that I ignored").
 */
export const START_NOW_DETAIL =
  'Give the link to Claude Code, Codex, Cursor or another coding agent. It asks for your email, Tangle emails you one approval link, ' +
  'and the agent gets no key until you approve it. Signing up charges nothing. There is no free credit: paid calls draw on credit you add.';

/**
 * The block as Markdown: an H2 for .md copies and llms-full.txt; llms.txt keeps "## Optional" last, so it gets a bold lead.
 * @param {string} tag
 * @param {{ heading?: boolean }} [options]
 * @returns {string}
 */
export function startNowMarkdown(tag, { heading = true } = {}) {
  return [heading ? '## Start now' : '**Start now.**', '', `Try it: [${START_NOW_LINK_TEXT}](${setupLink(tag)}). ${START_NOW_DETAIL}`, ''].join('\n');
}
