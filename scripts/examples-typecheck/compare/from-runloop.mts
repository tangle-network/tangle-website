import { Sandbox } from "@tangle-network/sandbox";

const client = new Sandbox(); // reads TANGLE_API_KEY
const wait = { timeoutMs: 300_000 };

const box = await client.create({
  agent: false,
  git: {
    url: "https://github.com/tangle-network/sandbox-demo",
  },
  maxLifetimeSeconds: 900,
  deleteAfterStoppedSeconds: 300,
  maxSpendUsd: 0.1,
});
try {
  const install = await box.exec("npm ci", wait);
  if (install.exitCode) throw new Error(install.stderr);
  const test = await box.exec("npm test", wait);
  console.log(test.exitCode, test.stdout);
} finally {
  await box.delete();
}
