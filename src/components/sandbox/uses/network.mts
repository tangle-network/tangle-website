import { Sandbox } from "@tangle-network/sandbox";
const client = new Sandbox({ apiKey: process.env.TANGLE_API_KEY! });
const box = (await client.get("eclipse-clouds"))!;

// What it was refused.
console.log(await box.egress.denials());

// Allow one more host while it runs.
const { policy } = await box.egress.get();
const hosts = [...(policy.allowDomains ?? []), "data.weather-archive.example"];
await box.egress.update({ ...policy, allowDomains: hosts });
