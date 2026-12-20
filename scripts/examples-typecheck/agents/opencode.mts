import { Sandbox } from "@tangle-network/sandbox";
import {
  type AgentProfile,
  agentInteractiveSessionRunRef as runRef,
  canonicalAgentProfileDigest as digest,
} from "@tangle-network/agent-interface";

// Our founder's public skills (drewstone/dotfiles), pinned to one
// commit. Point this at yours.
const skills = "https://raw.githubusercontent.com/drewstone/" +
  "dotfiles/8d61ec909cb106eca823a4f678c7501cb2317fde/claude/skills/";
const read = async (path: string) =>
  (await fetch(skills + path)).text();

const profile: AgentProfile = {
  name: "toast-climber", harness: "opencode",
  model: { default: "zai-coding-plan/glm-5.4" },
  resources: { skills: [
    { kind: "inline", name: "evolve",
      content: await read("evolve/SKILL.md") },
    { kind: "inline", name: "be-ambitious",
      content: await read("be-ambitious/SKILL.md") },
  ] },
};

// The GLM Coding Plan login, stored as a sandbox secret.
const glm = JSON.parse(process.env.GLM_LOGIN!);
const box = await new Sandbox().create({
  maxSpendUsd: 0.1, maxLifetimeSeconds: 900,
  secrets: [glm.apiKeyEnv],
  backend: { type: "opencode", profile, model: {
    model: "zai-coding-plan/glm-5.4",
    apiKeyEnv: glm.apiKeyEnv, baseUrl: glm.baseUrl } },
});
try {
  const sessionId = `watch-${Date.now()}`;
  const tui = box.session(sessionId).interactive();
  const start = { profile,
    requestedProfileDigest: digest(profile),
    initialPrompt: "Use your evolve skill. Build a hill-climbing loop " +
      "that makes the perfect toast. No toaster, no " +
      "internet: write toast.py, a toast simulator, then " +
      "climb it and print every round. Make no mistakes." };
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
  // Watch the agent work for five minutes.
  await new Promise((done) => setTimeout(done, 300_000));
  await live.close();
} finally {
  await box.delete();
}
