import { Sandbox } from "@tangle-network/sandbox";

const client = new Sandbox({ apiKey: process.env.TANGLE_API_KEY! });

const box = await client.create({
  runtime: "firecracker",
  backend: { type: "claude-code" },
  resources: { cpuCores: 4, memoryMB: 8192, diskGB: 20 },
});

await box.prompt(
  "Run Postgres in Docker, load ten thousand sample orders " +
    "and find the slowest query.",
);

const running = await box.exec("docker ps");
console.log(running.stdout);

await box.delete();
