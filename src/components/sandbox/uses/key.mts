import { Sandbox } from "@tangle-network/sandbox";
const client = new Sandbox({ apiKey: process.env.TANGLE_API_KEY! });

const host = "data.weather-archive.example";
await client.secrets.create("WEATHER_KEY", process.env.WEATHER_KEY!, { hosts: [host] });

const box = await client.create({
  secrets: ["WEATHER_KEY"],
  egressPolicy: { mode: "strict", allowDomains: [host] },
});
