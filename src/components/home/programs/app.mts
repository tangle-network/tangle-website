import { Sandbox } from "@tangle-network/sandbox";

const client = new Sandbox({ apiKey: process.env.TANGLE_API_KEY! });

const box = await client.create({ backend: { type: "claude-code" } });

await box.prompt(
  "Build a small to-do list app in plain Node, with no dependencies. " +
    "Start it on port 3000 with setsid and nohup, " +
    "so it keeps running after you finish.",
);

// Anyone with this link can open the app.
const link = await box.previewLinks.create(3000);
const { url } = await box.previewLinks.waitUntilReady(link.previewId);
console.log(url);
