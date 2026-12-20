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
  name: "pi-be-ambitious-camera", harness: "pi",
  model: { default: "glm-5.4" },
  prompt: { instructions: [
    "You run unattended in a demo sandbox and nobody " +
    "will answer questions. When a skill says to stop, " +
    "ask, or offer to run, choose the strongest option " +
    "yourself and carry it out: build it as real files " +
    "in this repo and run them. Never ask the user to " +
    "pick.",
    "Work in small visible steps: keep each note between " +
    "actions under three lines, then run a command or " +
    "write a file. Run code early and often, and show " +
    "the result.",
  ] },
  resources: {
    skills: [
    { kind: "inline", name: "be-ambitious",
      content: await read("be-ambitious/SKILL.md") },
    ],
    files: [{ path: ".pi/settings.json", resource: {
      kind: "inline", name: "settings.json",
      content: '{"hideThinkingBlock": true}\n' } }],
  },
};

// The GLM Coding Plan login, stored as a sandbox secret.
const glm = JSON.parse(process.env.GLM_LOGIN!);
const box = await new Sandbox().create({
  maxSpendUsd: 0.1, maxLifetimeSeconds: 900,
  secrets: [glm.apiKeyEnv],
  git: { url: "https://github.com/tangle-network/sandbox-demo" },
  backend: { type: "pi", profile, model: { model: "glm-5.4",
    apiKeyEnv: glm.apiKeyEnv, baseUrl: glm.baseUrl } },
});
try {
  const sessionId = `watch-${Date.now()}`;
  const tui = box.session(sessionId).interactive();
  const start = { profile,
    requestedProfileDigest: digest(profile),
    initialPrompt: "Use your be-ambitious skill. Center a div. Prove it " +
      "to the pixel. Make no mistakes." };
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
  let screen = "", trusted = false;
  const show = (bytes: Uint8Array) => {
    process.stdout.write(bytes);
    screen = (screen + new TextDecoder().decode(bytes)).slice(-4000);
    // Pi asks once whether to trust the repository: Enter trusts it.
    if (!trusted && screen.includes("Trust project folder?")) {
      trusted = true;
      setTimeout(() => live.write("\r"), 1500);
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
