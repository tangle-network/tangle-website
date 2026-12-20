import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { evaluate } from "./independent.mjs";

const input = readFileSync("inputs.json");
const grades = JSON.parse(input).map(([task, raw]) => evaluate(task, raw));
writeFileSync("grades.json", JSON.stringify({
  sha256: createHash("sha256").update(input).digest("hex"),
  grades,
}));
