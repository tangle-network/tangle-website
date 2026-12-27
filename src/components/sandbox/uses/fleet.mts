import { Sandbox } from "@tangle-network/sandbox";
const client = new Sandbox({ apiKey: process.env.TANGLE_API_KEY! });

const fleet = await client.fleets.create({
  agents: [
    { harness: "codex", task: "Show what the Sun does in Luxor." },
    { harness: "claude-code", task: "Draw the path from space." },
  ],
  placement: "dedicated",
  budgetUsd: 10,
});
const results = await fleet.runAll();
