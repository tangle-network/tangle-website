import { Sandbox } from "@tangle-network/sandbox";
import type { AgentProfile } from "@tangle-network/agent-interface";

const prompt = "Use your be-ambitious skill. Build the landing page " +
  "for Midnight Broth, a ramen stall that only opens after " +
  "midnight. One file, site/index.html. Make no mistakes.";

// Our founder's be-ambitious skill (drewstone/dotfiles), pinned.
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
const login = JSON.parse(process.env.CLAUDE_LOGIN!);

// Four sandboxes at once, the same prompt in each.
const pages = await Promise.all([1, 2, 3, 4].map(async () => {
  const box = await new Sandbox().create({
    maxSpendUsd: 0.02, maxLifetimeSeconds: 900,
    secrets: [login.secretEnv],
    backend: { type: "claude-code", profile,
      model: { cliAuth: login } },
  });
  try {
    for await (const event of box.streamPrompt(prompt)) {
      console.log(box.id, event.type);
    }
    return await box.fs.read("site/index.html");
  } finally {
    console.log(box.id, await box.getSpendCap());
    await box.delete();
  }
}));
console.log(`${pages.length} versions of the site`);
