import { writeFile } from "node:fs/promises";
import { Sandbox } from "@tangle-network/sandbox";

const client = new Sandbox({
  apiKey: process.env.TANGLE_API_KEY!,
  baseUrl: "https://sandbox.tangle.tools",
});
const url = "https://github.com/tangle-network/sandbox-demo";
const commit = "22e8cadb5533d9567e051b3abaf866170c646dd2";

const task = (name: string) =>
  `Make test/${name}.test.js pass. Do not change the test.`;

const fleet = await client.fleets.create({
  agents: [
    { agentId: "cli", harness: "claude-code", task: task("cli") },
    { agentId: "dates", harness: "codex", task: task("dates") },
    { agentId: "format", harness: "opencode", task: task("format") },
  ],
  placement: "dedicated",
  defaults: { git: { url, ref: commit } },
  budgetUsd: 3,
});
try {
  for await (const event of fleet.run()) {
    if (event.type !== "agent.finished") continue;
    const { agentId, machineId, status } = event.result;
    const box = await fleet.sandbox(machineId);
    const diff = await box.exec(`git add -AN && git diff --binary ${commit}`);
    await writeFile(`${agentId}.patch`, diff.stdout);
    console.log(agentId, status);
  }
  console.log("Spent", (await fleet.spend()).spentUsd);
} finally {
  await fleet.delete();
}
