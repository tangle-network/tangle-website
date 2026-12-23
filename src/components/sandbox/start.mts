import { Sandbox } from "@tangle-network/sandbox";

const client = new Sandbox({ apiKey: process.env.TANGLE_API_KEY! });

const box = await client.create({
  git: { url: "https://github.com/tangle-network/sandbox-demo" },
  backend: { type: "claude-code" },
  resources: { cpuCores: 2, memoryMB: 4096, diskGB: 20 },
  maxSpendUsd: 5,
});

const run = await box.prompt(
  "Find the failing tests, fix the causes and run the suite again.",
);
console.log(run.response);
