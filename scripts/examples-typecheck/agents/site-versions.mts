import { mkdirSync, writeFileSync } from "node:fs";
import { Sandbox } from "@tangle-network/sandbox";
import type { AgentProfile } from "@tangle-network/agent-interface";

const prompt = "Use your be-ambitious skill. Build the landing page " +
  "for Midnight Broth, a ramen stall that only opens after " +
  "midnight. One file, site/index.html. Make no mistakes.";

// Pin the same skill in all four sandboxes.
const skill = await (await fetch("https://raw.githubusercontent.com/" +
  "drewstone/dotfiles/8d61ec909cb106eca823a4f678c7501cb2317fde/" +
  "claude/skills/be-ambitious/SKILL.md")).text();
const profile: AgentProfile = {
  name: "midnight-broth", harness: "claude-code",
  model: { default: "claude-sonnet-5-5" },
  resources: { skills: [
    { kind: "inline", name: "be-ambitious", content: skill },
  ] },
};
// A Claude plan login, stored as a sandbox secret.
const claude = JSON.parse(process.env.CLAUDE_LOGIN!);
const out = process.env.OUT ?? "out";
mkdirSync(out, { recursive: true });
const t0 = Date.now();
const results = await Promise.all([1, 2, 3, 4].map(async (n) => {
  const id = `v${n}`;
  const box = await new Sandbox().create({
    maxSpendUsd: 0.02, maxLifetimeSeconds: 900,
    secrets: [claude.secretEnv],
    backend: { type: "claude-code", profile,
      model: { cliAuth: claude } },
  });
  const startMs = Date.now() - t0;
  console.log(id, box.id, startMs);
  try {
    for await (const event of box.streamPrompt(prompt)) {
      console.log(box.id, event.type);
    }
    const endMs = Date.now() - t0;
    const html = await box.fs.read("site/index.html")
      .catch(() => box.fs.read("/home/agent/site/index.html"));
    writeFileSync(`${out}/${id}.html`, html);
    return { id, sandboxId: box.id, startMs, endMs };
  } finally {
    try {
      console.log(box.id, await box.getSpendCap());
    } finally {
      await box.delete();
    }
  }
}));
writeFileSync(`${out}/summary.json`, JSON.stringify(results, null, 2));
