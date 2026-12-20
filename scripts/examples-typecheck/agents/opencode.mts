import { Sandbox } from "@tangle-network/sandbox";
import {
  type AgentProfile,
  agentInteractiveSessionRunRef as runRef,
  canonicalAgentProfileDigest as digest,
} from "@tangle-network/agent-interface";

import { readFile } from "node:fs/promises";
import { join } from "node:path";

// Put the skills you want to send in ./skills, or set SKILLS_DIR.
const read = (path: string) =>
  readFile(join(process.env.SKILLS_DIR ?? "skills", path), "utf8");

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
  const session = await tui.start({ ...start, run: runRef({
    provider: "tangle-sandbox", environmentId: box.id, sessionId,
    executionId: `interactive-execution-${sessionId}` }, start) });
  // Open this link to watch the agent's terminal live.
  const target = new URLSearchParams({
    interactive: session.ref.run.sessionId,
    incarnationId: session.ref.incarnationId,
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
