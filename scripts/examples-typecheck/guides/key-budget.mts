import OpenAI from "openai";

const client = new OpenAI({
  apiKey: process.env.TANGLE_API_KEY,
  baseURL: "https://router.tangle.tools/v1",
});

// OpenAI's types omit usage.cost, OpenRouter's field for the charge.
type Charged = OpenAI.ChatCompletion & {
  usage: OpenAI.CompletionUsage & { cost?: number };
};

try {
  const response = (await client.chat.completions.create({
    model: "google/gemini-3.8-flash",
    max_tokens: 2000,
    messages: [{ role: "user", content: "One sentence on sandboxes." }],
  })) as Charged;
  console.log(response.choices[0].message.content);
  console.log("charged USD", response.usage.cost);
} catch (error) {
  if (!(error instanceof OpenAI.APIError) || error.status !== 402) throw error;
  console.log("Refused, not charged:", error.code);
}
