// Add the returned tools to a server-side Vercel AI SDK agent.
// Install ai and @tangle-network/sandbox. Use the IDs of the agent in
// your existing, budgeted Tangle fleet. Running the tool uses its credit.
// @ts-check
import { vercelAiFleetTools } from "@tangle-network/sandbox/agent";

/**
 * @param {import("@tangle-network/sandbox").Sandbox} client
 * @param {string} fleetId
 * @param {string} agentId
 */
export async function teamTools(client, fleetId, agentId) {
  if (!fleetId || !agentId) throw new Error("Missing parent agent");
  return vercelAiFleetTools(client, {
    allow: ["sandbox_fleet_run"],
    parent: { fleetId, agentId },
  });
}
