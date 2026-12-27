const box = await client.create({ name: "Eclipse map" });
const [map, times] = await box.agents.startMany([
  { name: "Map", backend: { type: "claude-code" } },
  { name: "Times", backend: { type: "codex" } },
]);
await Promise.all([
  map.prompt("Draw the path of the shadow."),
  times.prompt("Check every time against the table."),
]);
