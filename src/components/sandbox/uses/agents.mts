import { Sandbox } from "@tangle-network/sandbox";
const client = new Sandbox({ apiKey: process.env.TANGLE_API_KEY! });

const fleet = await client.fleets.create({
  agents: [
    { harness: "claude-code", task: "Draw the path of the shadow." },
    { harness: "codex", task: "Check every time against the table." },
  ],
  placement: { agentsPerSandbox: 2 },
});
const results = await fleet.runAll();
