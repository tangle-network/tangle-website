/**
 * The one-paragraph prompt a person pastes into their coding agent (Claude Code, Codex, Cursor) to get set up on Tangle.
 *
 * /agent/ prints it with a copy button, and public/llms.txt and public/agent-setup.md quote it word for word.
 * `pnpm check:llms` (scripts/check-llms.mjs) fails when either file stops quoting this exact text, so change it here
 * and paste the new text into both files.
 */

/** Where the person's email goes. /agent/ swaps it for the address typed into its email box. */
export const EMAIL_PLACEHOLDER = '<your email>';

export const AGENT_PROMPT =
  `Set me up on Tangle. Fetch https://tangle.tools/agent-setup.md and follow it exactly. ` +
  `Sign me up with my email, ${EMAIL_PLACEHOLDER}, so Tangle emails me one approval link, tell me the confirmation code, and wait while I approve. ` +
  `If Tangle says my account has no credit, give me the add-credits link, or ask me to open my invitation credit link if I have one. ` +
  `Then make one real call with Tangle Sandbox: create a sandbox, run \`echo hello from tangle && uname -s\` in it, and delete it. ` +
  `Report the command's output, the sandbox id and whether the delete succeeded, then tell me which of the setup file's four parts ` +
  `(sandboxes, inference, integrations, products) this project needs next. Never print, log or commit the API key.`;
