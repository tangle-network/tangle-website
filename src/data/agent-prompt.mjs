/**
 * The prompt a person pastes into their coding agent (Claude Code, Codex, Cursor) to get set up on Tangle.
 *
 * /agent/ prints it with a copy button, and src/data/llms.md and public/agent-setup.md quote it word for word.
 * `pnpm check:llms` (scripts/check-llms.mjs) fails when either file stops quoting this exact text, so change it here
 * and paste the new text into both files.
 */

export const EMAIL_REQUEST = 'Ask for my email.';

export const AGENT_PROMPT = `Help me try Tangle Sandbox. Use the commands in https://sandbox.tangle.tools/agent-setup.md.

1. Before sign-in, estimate five minutes of compute on the default sandbox using https://sandbox.tangle.tools/v1/pricing/sandboxes.

2. ${EMAIL_REQUEST} Request a new key with --products sandbox --budget-usd 1. Show me the confirmation code and wait for my approval. Never print, log or commit the key.

3. Verify the key is for Sandbox only with a lifetime budget of 1 USD. Stop if either differs. Check my prepaid balance. If it cannot cover the run, give me the add-credits link and stop.

4. Create one default sandbox with maxLifetimeSeconds set to 300. Save its ID. Run \`echo hello from tangle && uname -s\` inside it. Always delete it by ID, even if the command fails. Report the output, ID and deletion result.`;
