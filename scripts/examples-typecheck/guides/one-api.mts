import { Sandbox } from "@tangle-network/sandbox";

const client = new Sandbox({
  apiKey: process.env.TANGLE_API_KEY!,
  baseUrl: "https://sandbox.tangle.tools",
});

const box = await client.create({
  git: { url: "https://github.com/tangle-network/sandbox-demo" },
  backend: { type: "claude-code" }, // or "codex", "opencode", "pi"
  maxSpendUsd: 1,
  idleTimeoutSeconds: 600,
});
console.log("Sandbox", box.id);

try {
  const run = await box.prompt(
    "npm test fails. Fix the cause. Do not change the tests.",
  );
  if (!run.success) throw new Error(run.error ?? run.status);
  console.log(run.response);

  const tests = await box.exec("npm test");
  console.log(tests.exitCode === 0 ? "Tests pass" : "Tests fail");
  console.log((await box.exec("git diff")).stdout);
} finally {
  await box.stop();
}
