import { Sandbox } from "@tangle-network/sandbox";

const client = new Sandbox({
  apiKey: process.env.TANGLE_API_KEY!,
  baseUrl: "https://sandbox.tangle.tools",
});

// A Ralph loop: the same prompt, a fresh agent each pass, one workspace, until the tests pass.
// The branch holds SPEC.md, PROMPT.md, PROGRESS.md and 41 failing tests.
const box = await client.create({
  git: { url: "https://github.com/tangle-network/sandbox-demo", ref: "ralph-cron" },
  backend: {
    type: "claude-code",
    model: { cliAuth: { account: "me", secretEnv: "CLAUDE_TOKEN", format: "token" } },
  },
  secrets: ["CLAUDE_TOKEN"], // your Claude plan pays for the model
  resources: { cpuCores: 2, memoryMB: 4096, diskGB: 10 },
  maxLifetimeSeconds: 3600, // the spending cap: at most one hour of compute
});
try {
  const prompt = (await box.exec("cat PROMPT.md")).stdout;
  await box.exec("git config user.name ralph && git config user.email ralph@tangle.tools");
  const check = "npm test --silent > /tmp/tap; s=$?; grep -E '^# (tests|pass)' /tmp/tap; exit $s";
  console.log((await box.exec(check)).stdout); // before the first pass

  for (let pass = 1; pass <= 12; pass++) {
    const turn = await box.prompt(prompt, { sessionId: `pass-${pass}` }); // a new session each pass
    if (!turn.success) throw new Error(turn.error);

    // The stop condition is the test suite, never the agent's own word.
    const tests = await box.exec(check);
    await box.exec(`git add -A && git commit -qm "pass ${pass}: $(tail -n 1 PROGRESS.md)"`);
    const commit = await box.exec("git show --stat --format=%s HEAD");
    console.log(commit.stdout, tests.stdout, turn.usage);
    if (tests.exitCode === 0) break;
  }
} finally {
  await box.delete();
}
