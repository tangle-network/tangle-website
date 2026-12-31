import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic({
  baseURL: "https://router.tangle.tools",
  apiKey: process.env.TANGLE_API_KEY,
});

const reply = await client.messages.create({
  model: "google/gemini-4-argon",
  max_tokens: 1024,
  system: "Reply with only the order ID.",
  messages: [
    { role: "user", content: "Order TR-48213 arrived with a cracked lid." },
  ],
});

console.log(reply.content);
