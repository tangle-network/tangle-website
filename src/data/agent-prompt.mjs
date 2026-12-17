/**
 * The prompt a person pastes into their coding agent (Claude Code, Codex, Cursor) to get set up on Tangle.
 *
 * /agent/ prints it with a copy button, and src/data/llms.md and public/agent-setup.md quote it word for word.
 * `pnpm check:llms` (scripts/check-llms.mjs) fails when either file stops quoting this exact text, so change it here
 * and paste the new text into both files.
 */

/** Where the person's email goes. /agent/ swaps it for the address typed into its email box. */
export const EMAIL_PLACEHOLDER = '<your email>';

export const AGENT_PROMPT = `Help me try Tangle Sandbox. Follow https://sandbox.tangle.tools/agent-setup.md for the current setup commands.

1. Before asking me to sign in, read https://sandbox.tangle.tools/v1/pricing/sandboxes and show me the estimated compute cost for five minutes on the default sandbox.
2. Ask for my email (${EMAIL_PLACEHOLDER}) and request a sandbox-only key with a lifetime budget of 1 USD. Show me the confirmation code and wait for my approval. Never print, log or commit the key.
3. If my prepaid balance cannot cover the run, stop before creating anything and give me the add-credits link.
4. Create one default sandbox with a five-minute lifetime. Save its ID, run \`echo hello from tangle && uname -s\` in that sandbox, and delete it by ID even if the command fails. Report the output, ID and deletion result.`;
