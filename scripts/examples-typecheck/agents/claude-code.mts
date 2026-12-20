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
  name: "sharpen-claude", harness: "claude-code",
  model: { default: "claude-opus-5-5" },
  resources: { skills: [
    { kind: "inline", name: "sharpen",
      content: await read("sharpen/SKILL.md") },
    { kind: "inline", name: "reframe",
      content: await read("reframe/SKILL.md") },
    { kind: "inline", name: "be-ambitious",
      content: await read("be-ambitious/SKILL.md") },
  ] },
};

// A Claude plan login, stored as a sandbox secret.
const login = JSON.parse(process.env.CLAUDE_LOGIN!);
const box = await new Sandbox().create({
  maxSpendUsd: 0.1, maxLifetimeSeconds: 900,
  secrets: [login.secretEnv],
  backend: { type: "claude-code", profile,
    model: { cliAuth: login } },
});
try {
  const sessionId = `watch-${Date.now()}`;
  const tui = box.session(sessionId).interactive();
  const start = { profile,
    requestedProfileDigest: digest(profile),
    initialPrompt: "Use your sharpen skill and run it: build me a " +
      "company. You pick which one. Then use your reframe " +
      "skill on it and run that too. Make no mistakes." };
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
