import { Sandbox } from "@tangle-network/sandbox";

const client = new Sandbox({
  apiKey: process.env.TANGLE_API_KEY!,
});

const box = await client.createIsolated({
  agent: false,
  runtime: "firecracker",
  egressPolicy: {
    mode: "strict",
    allowDomains: ["registry.npmjs.org"],
  },
  maxLifetimeSeconds: 300,
});
await box.exec(
  "npm install left-pad@1.3.0 --ignore-scripts --no-audit --no-fund",
);
await box.egress.update({ mode: "blocked" });
