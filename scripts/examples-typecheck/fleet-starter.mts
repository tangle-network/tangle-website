// Install @tangle-network/sandbox and set TANGLE_API_KEY in your server environment.
// Run with Node 22.18+ as "node fleet-starter.mts". Requires five concurrent
// sandboxes. This starts a paid run with a shared $3 budget.
import { Sandbox } from "@tangle-network/sandbox";

const apiKey = process.env.TANGLE_API_KEY;
if (!apiKey) throw new Error("Set TANGLE_API_KEY first.");
const client = new Sandbox({ apiKey, baseUrl: "https://sandbox.tangle.tools" });
const repo = "https://github.com/tangle-network/sandbox-demo";
const packages = ["api", "web", "worker", "cli", "shared"];
const review = (name: string) =>
  `Review packages/${name} for unhandled promise rejections. Answer file:line per finding, or none.`;

const fleet = await client.fleets.create({
  agents: packages.map(id => ({ agentId: id, task: review(id) })),
  defaults: { git: { url: repo }, backend: { type: "codex" } },
  placement: "dedicated",
  budgetUsd: 3,
});
try {
  const results = await fleet.runAll();
  for (const r of results) console.log(r.agentId, r.result?.response ?? r.status);
} finally { await fleet.delete(); }
