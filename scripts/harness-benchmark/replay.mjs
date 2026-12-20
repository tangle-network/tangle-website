import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { score } from "./score.mjs";

const rows = JSON.parse(readFileSync("submissions.json", "utf8"));
const results = rows.map(([task, raw]) => score(task, raw));
const sha256 = createHash("sha256").update(JSON.stringify(rows)).digest("hex");
writeFileSync("scores.json", JSON.stringify({ sha256, results }));
console.log(JSON.stringify({ received: rows.length, sha256 }));
