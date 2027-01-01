import { randomUUID } from "node:crypto";
import { Sandbox } from "@tangle-network/sandbox";

async function reply(customerId: string, customerKey: string, text: string, messageId: string) {
  const client = new Sandbox({ apiKey: customerKey, baseUrl: "https://sandbox.tangle.tools" });
  try {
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
  } catch (error) {
    if ((error as { code?: string }).code !== "KEY_BUDGET_EXHAUSTED") throw error;
    return "Your budget is used up.";
  }
}

const key = process.env.CUSTOMER_KEY!;
console.log(await reply("42", key, "Order 4821, the red Marin bike, arrived without pedals.", randomUUID()));
console.log(await reply("42", key, "Which order was that, and what was missing?", randomUUID()));
