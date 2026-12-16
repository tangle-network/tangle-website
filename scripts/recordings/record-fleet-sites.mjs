// Records the production fleet run the homepage's "Design studio" tab replays (src/data/recordings/festival-sites.json).
// It runs the same fleet as scripts/examples-typecheck/create-files.mts in "studio" mode, and also polls each agent's
// messages every 1.5 s so the replay can show what each terminal printed and when.
//
//   node record-fleet-sites.mjs <out dir> < input.json     input: {"apiKey", "cliAuth", "model"}
//   python3 -I compact_fleet_run.py <out dir> <repo root>    writes the page's data and public/recordings/festival-sites/
//
// Run it from a host with open egress and @tangle-network/sandbox installed. cliAuth names a stored Claude plan token
// (see docs.tangle.tools/sandbox/cloud-agents-claude-code), so the agents bill no model tokens. The key and the token
// never reach the output: credential-shaped fields are dropped. It deletes each sandbox, then the fleet, and confirms.
// Writes OUT/raw.jsonl (every observation, timed), OUT/ids.json (for cleanup), OUT/<agent>.html, OUT/summary.json.
import { readFileSync, writeFileSync, appendFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { Sandbox } from "@tangle-network/sandbox";

const OUT = process.argv[2];
if (!OUT) throw new Error("usage: node record-fleet-sites.mjs <out dir> < secrets.json");
mkdirSync(OUT, { recursive: true });
const { apiKey, cliAuth, model } = JSON.parse(readFileSync(0, "utf8"));
if (!apiKey || !cliAuth?.secretEnv) throw new Error("stdin needs apiKey and cliAuth");

const client = new Sandbox({ apiKey, baseUrl: "https://sandbox.tangle.tools" });
const t0 = Date.now();
const at = () => Date.now() - t0;
const log = (entry) => appendFileSync(join(OUT, "raw.jsonl"), JSON.stringify({ atMs: at(), ...entry }) + "\n");
const scrub = (v) => JSON.parse(JSON.stringify(v, (k, x) => (/key|token|secret|authorization/i.test(k) && typeof x === "string" ? undefined : x)));

// The same brief and the same task text as create-files.mts in "studio" mode.
const brief = "Sunfold, a three-day outdoor music festival on a hillside, 12 to 14 June. " +
  "Three stages, eighteen artists (invent them), weekend tickets from 89 euros.";
const styles = {
  dusk: "landscape illustration at dusk",
  press: "Swiss International Style poster",
  pulse: "electronic music flyer",
};
const path = "/home/agent/site/index.html";
const agents = Object.entries(styles).map(([agentId, direction]) => ({
  agentId,
  task: `Build the festival's one-page website in the style of a ${direction}. ` +
    "Include a hero, a lineup visitors can filter by day, and a ticket section. " +
    "Use one self-contained HTML file with CSS, inline SVG and a short inline script. " +
    "No external fonts, images or requests. Make it work from 360 to 1440 pixels wide. " +
    `Save it at ${path}. Brief: ${brief}`,
}));

const startedAt = new Date().toISOString();
log({ kind: "start", startedAt, model, agents });
const fleet = await client.fleets.create({
  agents,
  placement: "dedicated",
  budgetUsd: 3,
  defaults: {
    backend: { type: "claude-code", model: { model, cliAuth } },
    secrets: [cliAuth.secretEnv],
    maxLifetimeSeconds: 3600,
  },
});
const ids = { fleetId: fleet.fleetId, agents: fleet.agents.map(a => ({ agentId: a.agentId, machineId: a.machineId, sandboxId: a.sandboxId, sessionId: a.sessionId })) };
writeFileSync(join(OUT, "ids.json"), JSON.stringify(ids, null, 1));
log({ kind: "created", ...ids });

let running = true;
const seen = new Map(); // agentId -> Map(partKey -> json)
async function watch(agent) {
  const box = await client.get(agent.sandboxId);
  const parts = new Map();
  seen.set(agent.agentId, parts);
  while (running) {
    try {
      const messages = await box.messages({ sessionId: agent.sessionId, limit: 1000 });
      messages.forEach((m, mi) => {
        (m.parts ?? []).forEach((p, pi) => {
          const key = `${mi}:${pi}`;
          const json = JSON.stringify(p);
          if (parts.get(key) !== json) {
            parts.set(key, json);
            log({ kind: "part", agentId: agent.agentId, message: mi, role: m.role, index: pi, status: m.metadata?.status, part: scrub(p) });
          }
        });
      });
    } catch (error) {
      log({ kind: "poll-error", agentId: agent.agentId, error: String(error?.message ?? error).slice(0, 300) });
    }
    await new Promise(r => setTimeout(r, 1500));
  }
}
const watchers = fleet.agents.map(watch);

let finished;
try {
  for await (const event of fleet.run(undefined, { timeoutMs: 20 * 60_000 })) {
    log({ kind: "fleet-event", type: event.type, event: scrub(event) });
    console.log(at(), event.type, event.agentId ?? event.result?.agentId ?? "", event.result?.status ?? "");
    if (event.type === "fleet.finished") finished = event;
  }
} catch (error) {
  log({ kind: "run-error", error: String(error?.message ?? error) });
  console.error("run error", error?.message);
}
await new Promise(r => setTimeout(r, 4000)); // one more poll after the turns end
running = false;
await Promise.allSettled(watchers);

const endedAt = new Date().toISOString();
try {
  const files = await fleet.collectArtifacts(fleet.agents.map(a => ({ machineId: a.machineId, path, label: a.agentId })));
  for (const f of files) {
    if (f.label && f.content) writeFileSync(join(OUT, f.label + ".html"), f.content);
    log({ kind: "artifact", label: f.label, bytes: f.content?.length ?? 0, error: f.error });
  }
} catch (error) { log({ kind: "artifact-error", error: String(error?.message ?? error) }); }

let spend, usage;
try { spend = await fleet.spend(); } catch (e) { log({ kind: "spend-error", error: String(e?.message ?? e) }); }
try { usage = await fleet.usage(); } catch (e) { log({ kind: "usage-error", error: String(e?.message ?? e) }); }
const charges = {};
for (const a of fleet.agents) {
  try { charges[a.agentId] = await client.fleets.sandboxChargeUsd(a.sandboxId); } catch (e) { charges[a.agentId] = "error: " + String(e?.message ?? e).slice(0, 120); }
}
log({ kind: "spend", spend: scrub(spend), usage: scrub(usage), charges });
writeFileSync(join(OUT, "summary.json"), JSON.stringify(scrub({ startedAt, endedAt, ids, finished, spend, usage, charges, sdk: "1.0.1120", model }), null, 1));
console.log("summary written; deleting");

// Delete each recorded sandbox, one at a time, and confirm it is gone; then the fleet.
for (const a of ids.agents) {
  try {
    const ack = await client.delete(a.sandboxId);
    log({ kind: "deleted", sandboxId: a.sandboxId, ack: scrub(ack) });
  } catch (e) { log({ kind: "delete-error", sandboxId: a.sandboxId, error: String(e?.message ?? e) }); }
}
try { await fleet.delete(); log({ kind: "fleet-deleted", fleetId: ids.fleetId }); } catch (e) { log({ kind: "fleet-delete-error", error: String(e?.message ?? e) }); }
for (const a of ids.agents) {
  let gone;
  try { const box = await client.get(a.sandboxId); gone = !box || ["deleted", "terminated", "deleting"].includes(String(box.status)); log({ kind: "confirm", sandboxId: a.sandboxId, status: box?.status ?? null }); }
  catch (e) { gone = /404|not found/i.test(String(e?.message)); log({ kind: "confirm", sandboxId: a.sandboxId, error: String(e?.message ?? e).slice(0, 200) }); }
  console.log("confirm", a.sandboxId, gone ? "gone" : "STILL PRESENT");
}
console.log("done", at());
