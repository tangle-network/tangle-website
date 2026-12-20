import { Sandbox } from "@tangle-network/sandbox";
import {
  type AgentProfile,
  agentInteractiveSessionRunRef as runRef,
  canonicalAgentProfileDigest as digest,
} from "@tangle-network/agent-interface";

const skills = "https://raw.githubusercontent.com/drewstone/" +
  "dotfiles/8d61ec909cb106eca823a4f678c7501cb2317fde/claude/skills/";
const read = async (path: string) => {
  const file = await fetch(skills + path);
  if (!file.ok) throw new Error(path);
  return file.text();
};

const cases = "harden/references/adversarial-cases.md";
const profile: AgentProfile = {
  name: "time-machine-hardener", harness: "codex",
  model: { default: "gpt-6.2-astra" },
  resources: {
    instructions: "Use Python's standard library. Keep the " +
      "simulator under 20 lines. Run each trip separately. " +
      "Use report.md for the skill log. This sandbox has " +
      "no external logging tools.",
    skills: [
      { kind: "inline", name: "harden",
        content: await read("harden/SKILL.md") },
      { kind: "inline", name: "be-ambitious",
        content: await read("be-ambitious/SKILL.md") },
    ],
    files: [{
      path: `.codex/skills/${cases}`,
      resource: { kind: "inline", name: cases, content: await read(cases) },
    }],
  },
};

// A ChatGPT plan login for Codex, stored as a sandbox secret.
const login = JSON.parse(process.env.CODEX_LOGIN!);
const box = await new Sandbox().create({
  maxSpendUsd: 0.1, maxLifetimeSeconds: 900,
  secrets: [login.secretEnv],
  backend: { type: "codex", profile,
    model: { cliAuth: login } },
});
try {
  const repo = await box.exec("git init -q -b main");
  if (repo.exitCode) throw new Error(repo.stderr);

  const sessionId = `watch-${Date.now()}`;
  const tui = box.session(sessionId).interactive();
  const start = { profile,
    requestedProfileDigest: digest(profile),
    initialPrompt: "Use your harden skill. Ship time travel behind " +
      "a feature flag. In Python, try a trip with it off, visit " +
      "1955 with it on, then try to erase Grandpa. " +
      "No paradoxes on main." };
  const started = await tui.start({ ...start, run: runRef({
    provider: "tangle-sandbox", environmentId: box.id, sessionId,
    executionId: `interactive-execution-${sessionId}` }, start) });
  // Open this exact terminal, even if the session has been restarted.
  const target = new URLSearchParams({
    interactive: started.ref.run.sessionId,
    incarnationId: started.ref.incarnationId,
  });
  console.log("Watch it live: https://sandbox.tangle.tools/dashboard/" +
    `sandbox/${box.id}?${target}`);
  const show = (bytes: Uint8Array) => process.stdout.write(bytes);
  const live = await tui.attach({ cols: 120, rows: 32,
    handlers: { onOutput: (_, b) => show(b), onData: show } });
  await new Promise((done) => setTimeout(done, 100_000));
  await live.close();
} finally {
  await box.delete();
}
