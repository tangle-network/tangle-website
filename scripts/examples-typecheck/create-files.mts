// npm install @tangle-network/sandbox
// Set TANGLE_API_KEY on your server. With Node 22.18 or newer, choose one:
// node create-files.mts studio "An outdoor music festival in June"
// node create-files.mts shop "An A3 festival poster on matte paper"
// Each command starts a paid run. The sites are generated from scratch.
// Review generated files before you open or publish them.
import { mkdtemp, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Sandbox } from "@tangle-network/sandbox";

const [mode, brief] = process.argv.slice(2);
if ((mode !== "studio" && mode !== "shop") || !brief?.trim()) {
  throw new Error('Choose "studio" or "shop" and pass a quoted brief.');
}
const apiKey = process.env.TANGLE_API_KEY;
if (!apiKey) throw new Error("Set TANGLE_API_KEY first.");
const client = new Sandbox({ apiKey, baseUrl: "https://sandbox.tangle.tools" });
const styles = { dusk: "landscape illustration", press: "Swiss poster", pulse: "electronic music flyer" };
const markets = { de: "German", fr: "French", es: "Spanish", pt: "Brazilian Portuguese", ja: "Japanese" };
const specs = mode === "studio" ? styles : markets;
const extension = mode === "studio" ? "html" : "md";
const path = "/home/agent/draft." + extension;
const agents = Object.entries(specs).map(([agentId, direction]) => ({
  agentId,
  task: (mode === "studio"
    ? `Create one self-contained responsive event page in the style of a ${direction}. Use HTML, CSS and inline SVG. No scripts or external resources.`
    : `Write a product title and short listing in ${direction} using only the facts given.`)
    + ` Save it at ${path}. Brief: ${brief}`,
}));

async function save(files: { label?: string; content: string }[]) {
  const dir = await mkdtemp(join(process.cwd(), "drafts-"));
  for (const { label, content } of files) {
    if (!label || !Object.hasOwn(specs, label) || !content.trim()) throw new Error("Missing draft");
    await writeFile(join(dir, label + "." + extension), content, { flag: "wx" });
  }
  console.log("Review the drafts in", dir);
}

const fleet = await client.fleets.create({
  agents, placement: "dedicated", budgetUsd: 3,
  defaults: { backend: { type: "codex" } },
});
try {
  const results = await fleet.runAll();
  const failed = results.find(r => r.status !== "completed");
  if (failed) throw new Error(failed.agentId + ": " + failed.status);
  const files = await fleet.collectArtifacts(
    fleet.agents.map(a => ({ machineId: a.machineId, path, label: a.agentId })),
  );
  await save(files);
} finally {
  await fleet.delete();
}
