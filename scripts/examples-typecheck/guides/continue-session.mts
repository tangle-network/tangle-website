import { Sandbox } from "@tangle-network/sandbox";

// Set TANGLE_API_KEY to a key with a spending budget before you start.
const client = new Sandbox({
  apiKey: process.env.TANGLE_API_KEY!,
  baseUrl: "https://sandbox.tangle.tools",
});

const box = await client.create({
  git: { url: "https://github.com/tangle-network/sandbox-demo" },
  backend: { type: "claude-code" }, // or "codex"
  idleTimeoutSeconds: 900,
});
console.log("Sandbox", box.id);

const sessionId = "fix-tests";
try {
  for (const step of [
    "Run npm test. Record the failures and your plan in PLAN.md.",
    "Follow PLAN.md. Fix the source and run the tests again.",
  ]) {
    const { executionId } = await box.dispatchPrompt(step, { sessionId });
    console.log("Run", executionId);
    const result = await box.session(sessionId).result({ executionId });
    if (!result.success) throw new Error(result.error ?? result.status);
    console.log(result.response);
  }
} finally {
  await box.stop();
}
