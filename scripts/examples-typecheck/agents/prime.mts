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
  name: "microwave-debugger", harness: "prime",
  model: { default: "glm-5.4" },
  resources: {
    instructions: "The prompt is the whole program. Use your " +
      "Python notebook. Say what you are checking before " +
      "each cell. Count ticks in code. Report both traces " +
      "and the diff in chat as your skill log.",
    skills: [
      { kind: "inline", name: "diagnose",
        content: await read("diagnose/SKILL.md") },
      { kind: "inline", name: "be-ambitious",
        content: await read("be-ambitious/SKILL.md") },
    ],
  },
};

// The GLM Coding Plan login, stored as a sandbox secret.
const glm = JSON.parse(process.env.GLM_LOGIN!);
const box = await new Sandbox().create({
  maxSpendUsd: 0.1, maxLifetimeSeconds: 900,
  secrets: [glm.apiKeyEnv],
  backend: { type: "prime", profile, model: {
    model: "glm-5.4",
    apiKeyEnv: glm.apiKeyEnv, baseUrl: glm.baseUrl } },
});
try {
  const sessionId = `watch-${Date.now()}`;
  const tui = box.session(sessionId).interactive();
  const start = { profile,
    requestedProfileDigest: digest(profile),
    initialPrompt: "Use your diagnose skill. Fix the halting " +
      "problem in my microwave. Start at t = 60, then " +
      "while t != 0: t -= 7. My burrito has been cooking " +
      "since 1998. Run 12 ticks, fix one line and stop at zero." };
  const session = await tui.start({ ...start, run: runRef({
    provider: "tangle-sandbox", environmentId: box.id, sessionId,
    executionId: `interactive-execution-${sessionId}` }, start) });
  // The account that started the sandbox can watch here.
  const target = new URLSearchParams({
    interactive: session.ref.run.sessionId,
    incarnationId: session.ref.incarnationId,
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
