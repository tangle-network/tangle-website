import assert from "node:assert/strict";
import { Sandbox } from "@tangle-network/sandbox";

const apiKey = process.env.TANGLE_API_KEY;
if (!apiKey) throw new Error("Set TANGLE_API_KEY");
const client = new Sandbox({
  apiKey,
  baseUrl: "https://sandbox.tangle.tools",
});

const box = await client.createIsolated({
  agent: false,
  runtime: "firecracker",
  egressPolicy: { mode: "blocked" },
  maxLifetimeSeconds: 300,
});
try {
  console.log("Sandbox", box.id);
  const receipt = box.createReceipt();
  assert.equal(
    receipt?.ownerContext, "isolated"
  );
  assert.deepEqual(
    receipt?.injectedSecrets, []
  );

  await box.write(
    "/tmp/task.py", "print(6 * 7)\n"
  );
  const result = await box.exec("python3 /tmp/task.py", {
    timeoutMs: 10_000,
  });
  assert.equal(result.exitCode, 0);
  assert.ok(result.stdout.trim() === "42");

  const log = await box.egress.activity();
  assert.ok(log.complete, "Incomplete network log");
  assert.equal(log.destinations.length, 0);
  console.log("42, no outbound requests recorded");
} finally {
  await box.delete();
}
