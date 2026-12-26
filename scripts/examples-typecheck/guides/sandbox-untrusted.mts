import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Sandbox } from "@tangle-network/sandbox";

const client = new Sandbox({
  apiKey: process.env.TANGLE_API_KEY!,
});

const box = await client.createIsolated({
  agent: false,
  runtime: "firecracker",
  egressPolicy: { mode: "blocked" },
  maxLifetimeSeconds: 300,
});
try {
  await box.write("task.py", await readFile("task.py", "utf8"));
  const run = await box.exec("python3 task.py", {
    timeoutMs: 10_000,
  });
  console.log(run.stdout + run.stderr);
  assert.equal(run.stdout.trim(), "42");
} finally {
  await box.delete();
}
