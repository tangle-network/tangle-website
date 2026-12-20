// Each story pairs a program that starts an agent with a continuous clip from its terminal on Tangle.
// scripts/recordings/record-agent-story.md lists the source language, sandbox and window for each recording.
// scripts/examples-typecheck checks the programs against the published SDKs with tsc and mypy.
import hermesTs from '../../scripts/examples-typecheck/agents/hermes.mts?raw';
import hermesPy from '../../scripts/examples-typecheck/agents/hermes.py?raw';
import piTs from '../../scripts/examples-typecheck/agents/pi.mts?raw';
import piPy from '../../scripts/examples-typecheck/agents/pi.py?raw';
import claudeTs from '../../scripts/examples-typecheck/agents/claude-code.mts?raw';
import claudePy from '../../scripts/examples-typecheck/agents/claude-code.py?raw';
import codexTs from '../../scripts/examples-typecheck/agents/codex.mts?raw';
import codexPy from '../../scripts/examples-typecheck/agents/codex.py?raw';
import primeTs from '../../scripts/examples-typecheck/agents/prime.mts?raw';
import primePy from '../../scripts/examples-typecheck/agents/prime.py?raw';
import opencodeTs from '../../scripts/examples-typecheck/agents/opencode.mts?raw';
import opencodePy from '../../scripts/examples-typecheck/agents/opencode.py?raw';

export type StoryClip = {
  /** The clip under /recordings/story/, an asciinema v2 recording at 120x32. */
  cast: string;
  /** Its length; the loop rests on the last frame, then starts again. */
  durationMs: number;
  /** The prompt the program gave the agent, as sent. */
  prompt: string;
  /** The model the agent's own screen names. */
  model: string;
  sandboxId: string;
  typescript: string;
  python: string;
};

/** The agents with a story, in the order the panel plays them: the best known first. */
export const STORY_ORDER = ['claude-code', 'codex', 'prime', 'opencode', 'pi', 'hermes'];

/** The line each program's profile starts on, so the editor opens where the agents differ. */
export const profileLine = (source: string) => {
  const index = source.split('\n').findIndex((line) => /^(const )?profile\b/.test(line));
  return index < 0 ? undefined : index + 1;
};

/** What each program prints once the agent starts: a link to its terminal, for the account that started the sandbox. */
export const WATCH_LINE = 'https://sandbox.tangle.tools/dashboard/sandbox/{sandbox}?interactive={session}';

export const story: Record<string, StoryClip> = {
  hermes: {
    cast: '/recordings/story/hermes-tdd-pi.cast', durationMs: 40_100, model: 'glm-5.4', sandboxId: 'sandbox-us1-d1baac541505',
    prompt: "Use your tdd skill. Find the last digit of pi. Write the failing test first. No rush, the computer is yours, but there is no internet. If the test can't go green, build the best pi digit machine you can and run it.",
    typescript: hermesTs, python: hermesPy,
  },
  pi: {
    cast: '/recordings/story/pi-center-a-div.cast', durationMs: 33_100, model: 'glm-5.4', sandboxId: 'sandbox-us1-e602fc8de2c9',
    prompt: 'Use your be-ambitious skill. Center a div. Prove it to the pixel. Make no mistakes.',
    typescript: piTs, python: piPy,
  },
  'claude-code': {
    cast: '/recordings/story/claude-code-company.cast', durationMs: 25_400, model: 'Opus 5.5', sandboxId: 'sandbox-us1-331697fe18a0',
    prompt: 'Use your sharpen skill and run it: build me a company. You pick which one. Then use your reframe skill on it and run that too. Make no mistakes.',
    typescript: claudeTs, python: claudePy,
  },
  codex: {
    cast: '/recordings/story/codex-time-travel.cast', durationMs: 22_500, model: 'GPT-6.2-Astra', sandboxId: 'sandbox-us1-a1ab8d243761',
    prompt: 'Use your harden skill. Ship time travel behind a feature flag. In Python, try a trip with it off, visit 1955 with it on, then try to erase Grandpa. No paradoxes on main.',
    typescript: codexTs, python: codexPy,
  },
  prime: {
    cast: '/recordings/story/prime-microwave.cast', durationMs: 27_000, model: 'glm-5.4', sandboxId: 'sandbox-us1-5b619888561d',
    prompt: 'Use your diagnose skill. Fix the halting problem in my microwave. Start at t = 60, then while t != 0: t -= 7. My burrito has been cooking since 1998. Run 12 ticks, fix one line and stop at zero.',
    typescript: primeTs, python: primePy,
  },
  opencode: {
    cast: '/recordings/story/opencode-toast.cast', durationMs: 34_900, model: 'glm-5.4', sandboxId: 'sandbox-us1-270c46b6bef6',
    prompt: 'Use your evolve skill. Build a hill-climbing loop that makes the perfect toast. No toaster, no internet: write toast.py, a toast simulator, then climb it and print every round. Make no mistakes.',
    typescript: opencodeTs, python: opencodePy,
  },
};

/** The install line above each program. */
export const STORY_INSTALL = {
  typescript: 'npm install @tangle-network/sandbox @tangle-network/agent-interface',
  python: 'pip install "tangle-sandbox[gateway]"',
};
