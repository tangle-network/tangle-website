/**
 * The prompt a person pastes into their coding agent (Claude Code, Codex, Cursor) to get set up on Tangle.
 *
 * /agent/ prints it with a copy button, and src/data/llms.md and public/agent-setup.md quote it word for word.
 * `pnpm check:llms` (scripts/check-llms.mjs) fails when either file stops quoting this exact text, so change it here
 * and paste the new text into both files.
 */

export const SIGNUP_STEP = 'Run tangle signup sandbox --budget-usd 1 --json. Show me the link and confirmation code. Wait for my approval, then repeat the command.';

export const AGENT_PROMPT = `Time my first Linux command on Tangle. Follow https://tangle.tools/agent-setup.md.

1. Install the Tangle CLI if needed. Run tangle sandbox try --json and show me the five-minute estimate.

2. ${SIGNUP_STEP} Never share the key.

3. Confirm the key is for Sandbox alone with a $1 lifetime cap. Use its key file to check tangle usage --balance --json. If credit is low or unknown, stop and show me the billing link.

4. Run tangle sandbox try --run --json once with that key. Show me the output, elapsed time and cleanup result. Never repeat a paid run automatically.`;
