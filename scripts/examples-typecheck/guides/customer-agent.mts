import { randomUUID } from "node:crypto";
import { Sandbox } from "@tangle-network/sandbox";

async function reply(customerId: string, customerKey: string, text: string, messageId: string) {
  const client = new Sandbox({ apiKey: customerKey, baseUrl: "https://sandbox.tangle.tools" });
  const instance = await client.instances.ensure({
    key: `customer:${customerId}`,
    profile: {
      version: "support-v1",
      backend: {
        type: "opencode",
        model: { model: "deepseek/deepseek-v4.1-flash" },
        profile: {
          name: "support",
          prompt: { systemPrompt: "You are the support agent for a bike shop. Answer in one sentence." },
        },
      },
    },
    create: {
      resources: { cpuCores: 2, memoryMB: 4096, diskGB: 20 },
      idleTimeoutSeconds: 900,
    },
  });
  let turn = await instance.turn(text, { thread: "main", turnId: messageId });
  while (turn.state === "running") {
    await new Promise((wait) => setTimeout(wait, 2_000));
    turn = await instance.turn(text, { thread: "main", turnId: messageId });
  }
  return turn.state === "completed" ? turn.text : `No answer: ${turn.state}`;
}

const key = process.env.CUSTOMER_KEY!;
for (const message of [
  "Order 4821 came without pedals.",
  "Which order, and what was missing?",
]) {
  console.log(await reply("42", key, message, randomUUID()));
}
