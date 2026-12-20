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
  metadata: { skillSource: "github:drewstone/dotfiles/" +
    "claude/skills/be-ambitious@8d61ec909cb106eca823a4f678c7501cb2317fde" },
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
