import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "https://router.tangle.tools/v1",
  apiKey: process.env.TANGLE_API_KEY,
});

const reply = await client.chat.completions.create({
  model: "google/gemini-4-argon",
  messages: [
    { role: "system", content: "Reply with only the order ID." },
    { role: "user", content: "Order TR-48213 arrived with a cracked lid." },
  ],
});

console.log(reply.choices[0].message.content);
