import { Sandbox } from "@tangle-network/sandbox";

const client = new Sandbox({ apiKey: process.env.TANGLE_API_KEY! });

const packages = ["api", "web", "worker", "cli", "shared"];
const fleet = await client.fleets.create({
  agents: packages.map((name) => ({
    agentId: name,
    task: `Find unhandled promise rejections in packages/${name}.`,
  })),
  placement: "dedicated", // a computer for each agent
  defaults: {
    git: { url: "https://github.com/tangle-network/sandbox-demo" },
    backend: { type: "codex" },
  },
  budgetUsd: 3,
});

for (const run of await fleet.runAll()) {
  console.log(run.agentId, run.result?.response);
}
await fleet.delete();
