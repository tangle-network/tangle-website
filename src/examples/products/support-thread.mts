import { Sandbox } from "@tangle-network/sandbox";

const client = new Sandbox({
  apiKey: process.env.TANGLE_API_KEY!,
  baseUrl: "https://sandbox.tangle.tools",
});

// One hosted instance per customer. The thread keeps its history across calls and deploys.
const instance = await client.instances.ensure({
  key: "customer:4821-deepseek",
  profile: {
    version: "support-v2",
    backend: {
      type: "opencode",
      model: { model: "deepseek/deepseek-v4.1-flash" },
      profile: {
        name: "support",
        prompt: { systemPrompt: "You are the support agent for a bike shop. Answer in one sentence." },
      },
    },
  },
  create: { resources: { cpuCores: 1, memoryMB: 2048, diskGB: 10 } },
});

async function ask(turnId: string, text: string) {
  let turn = await instance.turn(text, { thread: "orders", turnId });
  while (turn.state === "running") {
    await new Promise((wait) => setTimeout(wait, 3_000));
    turn = await instance.turn(text, { thread: "orders", turnId });
  }
  return turn.state === "completed" ? turn.text : turn.state;
}

console.log(await ask("turn-1", "Order 4821, the red Marin bike, arrived without pedals."));
console.log(await ask("turn-2", "Remind me: which order was that and what was missing?"));
