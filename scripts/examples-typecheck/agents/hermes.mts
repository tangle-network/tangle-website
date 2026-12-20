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

// Hermes reads skills as files in its workspace.
const files = [
  "tdd/SKILL.md",
  "be-ambitious/SKILL.md",
  "be-ambitious/references/orthogonal-moves.md"];
const profile: AgentProfile = {
  name: "hermes-tdd", harness: "hermes",
  resources: {
    files: await Promise.all(files.map(async (path) => ({
      path: `skills/${path}`,
      resource: { kind: "inline" as const, name: path,
        content: await read(path) } }))),
    instructions: "Your skills are installed in this workspace under " +
      "./skills/<name>/SKILL.md (available: tdd, " +
      "be-ambitious). When the user says \"use your <name> " +
      "skill\", first open ./skills/<name>/SKILL.md with " +
      "your file tool, say in one line that you are using " +
      "it, and follow it. Links inside a skill to " +
      "../<other>/SKILL.md point at " +
      "./skills/<other>/SKILL.md. There is no internet in " +
      "this sandbox: never search the web or install " +
      "packages; use the Python standard library.",
  },
};

// The GLM Coding Plan login, stored as a sandbox secret.
const glm = JSON.parse(process.env.GLM_LOGIN!);
const box = await new Sandbox().create({
  maxSpendUsd: 0.1, maxLifetimeSeconds: 900,
  secrets: [glm.apiKeyEnv],
  backend: { type: "hermes", profile, model: {
    provider: "zai-coding-plan", model: "glm-5.4",
    apiKeyEnv: glm.apiKeyEnv, baseUrl: glm.baseUrl } },
});
try {
  const sessionId = `watch-${Date.now()}`;
  const tui = box.session(sessionId).interactive();
  const start = { profile,
    requestedProfileDigest: digest(profile),
    initialPrompt: "Use your tdd skill. Find the last digit of pi. " +
      "Write the failing test first. No rush, the computer " +
      "is yours, but there is no internet. If the test " +
      "can't go green, build the best pi digit machine you " +
      "can and run it." };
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
  let screen = "";
  const show = (bytes: Uint8Array) => {
    process.stdout.write(bytes);
    screen = (screen + new TextDecoder().decode(bytes)).slice(-4000);
    // Hermes asks before it runs a script: allow it for this session.
    if (screen.includes("Allow for this session")) {
      screen = "";
      setTimeout(() => live.write("\x1b[B"), 1500); // Down
      setTimeout(() => live.write("\r"), 1900); // Enter
    }
  };
  const live = await tui.attach({ cols: 120, rows: 32,
    handlers: { onOutput: (_, b) => show(b), onData: show } });
  // Watch the agent work for five minutes.
  await new Promise((done) => setTimeout(done, 300_000));
  await live.close();
} finally {
  await box.delete();
}
