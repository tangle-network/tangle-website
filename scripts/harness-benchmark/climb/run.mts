import { setTimeout as sleep } from "node:timers/promises";
import { Sandbox } from "@tangle-network/sandbox";
import { checkPilots, message, planClimb, rounds, type Turn } from "./tasks.mts";
import { probeClimbRoutes, stageClimb, submitDecision } from "./controller.mts";

const api = new Sandbox({ apiKey: process.env.TANGLE_API_KEY!, baseUrl: "https://sandbox.tangle.tools" });
const waves = planClimb(process.argv.slice(2));
await probeClimbRoutes(api, waves);
for (const [index, jobs] of waves.entries()) {
  const histories = new Map<string, Turn[]>();
  let next = 0;
  await stageClimb(api, jobs, async (box, job, record) => {
    const turns: Turn[] = [];
    histories.set(job.id, turns);
    for (let n = 1; n <= rounds; ++n) {
      if (n > 1) {
        const due = Math.max(next, Date.now());
        next = due + 500;
        await sleep(due - Date.now());
      }
      const t = await submitDecision(box, job, n, message(job, turns));
      record(t);
      turns.push(t);
    }
  });
  if (!index && waves.length > 1) checkPilots(jobs, histories);
}
