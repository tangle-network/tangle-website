import { Sandbox } from "@tangle-network/sandbox";
import { plan, roundPrompt, type Grade } from "./workload.mts";
import { qualify, stage, submit } from "./runner.mts";

const api = new Sandbox({ apiKey: process.env.TANGLE_API_KEY!, baseUrl: "https://sandbox.tangle.tools" });
const waves = plan(process.argv.slice(2));
await qualify(api, waves);

for (const jobs of waves) {
  await stage(api, jobs, async (box, job, record) => {
    let last: Grade | undefined;
    for (let round = 1; round <= 4; round++) {
      const message = roundPrompt(job.task, round, last);
      const turn = await submit(box, job, round, message);
      record(turn);
      last = turn;
    }
  });
}
