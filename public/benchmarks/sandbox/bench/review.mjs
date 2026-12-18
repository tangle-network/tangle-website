import { writeFile } from "node:fs/promises";
import { Sandbox } from "@tangle-network/sandbox";

const apiKey = process.env.TANGLE_API_KEY;
if (!apiKey) throw new Error("Set TANGLE_API_KEY on the client");

const client = new Sandbox({ apiKey, baseUrl: "https://sandbox.tangle.tools" });
const repo = "tangle-network/sandbox-demo";
const sha = "cbdb8995baf1a6a4bb6c1be61cc7baae21d56bb7";
if (!/^[a-f0-9]{40}$/.test(sha)) throw new Error("Expected a full commit ID");

const box = await client.createIsolated({
  runtime: "firecracker",
  backend: { type: "opencode" },
  maxSpendUsd: 2,
  maxLifetimeSeconds: 1800,
  deleteAfterStoppedSeconds: 300,
  egressPolicy: { mode: "strict", allowDomains: ["github.com"] },
  git: { url: `https://github.com/${repo}.git`, ref: sha, depth: 1 }
});

try {
  const receipt = box.createReceipt();
  if (receipt?.ownerContext !== "isolated" || receipt.injectedSecrets?.length !== 0)
    throw new Error("Check the isolation receipt");
  if ((await box.getSpendCap()).maxSpendUsd !== 2)
    throw new Error("Missing $2 cap");

  await box.egress.update({ mode: "blocked", allowControlPlane: true });
  const head = await box.exec("git rev-parse HEAD");
  if (head.exitCode !== 0 || head.stdout.trim() !== sha)
    throw new Error("Checkout changed");

  const run = await box.prompt(
    "Run node --test test/dates.test.js. Fix the UTC day bug only in " +
    "packages/shared/src/dates.js. Rerun that test. Leave edits uncommitted.",
    { ttlMs: 15 * 60_000, timeoutMs: 16 * 60_000 }
  );
  if (!run.success) throw new Error("Agent did not finish");
  if (run.synthetic) throw new Error("No model ran: give the key Router access");

  const patch = await box.exec(
    `git diff --no-ext-diff --no-textconv --no-color ${sha} -- packages/shared/src/dates.js`
  );
  if (patch.exitCode !== 0 || !patch.stdout.trim() ||
      Buffer.byteLength(patch.stdout) > 65536)
    throw new Error("Expected a small, nonempty patch");
  await writeFile("fix.patch", patch.stdout, { flag: "wx", mode: 0o600 });
} finally {
  await box.delete();
}
