import { readFileSync } from "node:fs";
import { score } from "./score.mjs";

const read = (name: string) => readFileSync(new URL(name, import.meta.url), "utf8");
const tasks: { id: string; prompt: string; unit: string }[] = JSON.parse(read("tasks.json"));
const fields: Record<string, string> = {
  schedule: "jobs", pack: "jobs", tour: "points", wire: "edges", depots: "points",
};
export const rows = ["codex-a", "codex-b", "opencode", "pi", "prime", "hermes",
                     "nanocode", "openclaw", "factory-droids", "grok"];
export const repo = "b921b15c282e16d958b4c4d0c2120d5161420e2a";
export const init = `set -eu
cd /home/agent
git init -q -b main
printf '%s' '${Buffer.from(read("inputs.py")).toString("base64")}' | base64 -d > inputs.py
git add -f -- inputs.py
export GIT_AUTHOR_DATE='2026-12-20T00:00:00Z' GIT_COMMITTER_DATE='2026-12-20T00:00:00Z'
git -c user.name=Dispatch -c user.email=dispatch@example.invalid commit -qm 'Fix the workload' -- inputs.py
git rev-parse HEAD
git ls-tree -r --name-only HEAD`;

export interface Job {
  id: string; row: string; harness: string; task: string; model: string;
}

function job(id: string, row: string, task: string): Job {
  if (!rows.includes(row) || !tasks.some(t => t.id === task) || !/^[a-z0-9-]+$/.test(id))
    throw new Error("Unknown row, task or assignment");
  const plan = row.startsWith("codex-");
  return { id, row, task, harness: plan ? "codex" : row,
    model: plan ? "gpt-6.2-astra" : "scaledown/toolcall:free" };
}

export function plan(args: string[]) {
  if (args.length === 2) return [[job(`one-${args.join("-")}`, args[0], args[1])]];
  if (args.length !== 1 || args[0] !== "fleet") throw new Error("Use fleet or ROW TASK");
  const waves = new Map<string, Job[]>();
  const records = read("../../src/data/harness-benchmark/records.jsonl");
  for (const line of records.trim().split("\n")) {
    const r = JSON.parse(line);
    if (r.phase !== "benchmark" || !r.turns.some((t: {execution?: string}) => t.execution)) continue;
    const spec = job(r.id, r.row, r.task);
    if (spec.model !== r.model || spec.harness !== r.harness) throw new Error("Unknown route");
    if (!waves.has(r.wave)) waves.set(r.wave, []);
    waves.get(r.wave)!.push(spec);
  }
  return [...waves.values()];
}

export type Grade = { score: number | null; reason: string | null };

export function grade(task: string, raw?: string): Grade {
  if (raw === undefined) return { score: null, reason: "No submission" };
  const value = score(task, raw);
  if (value !== null) return { score: value, reason: null };
  const size = task === "depots" ? 4 : 80;
  let reason = "Invalid JSON";
  if (Buffer.byteLength(raw) > 4096) reason = "File exceeds 4096 bytes";
  else if (!/^[0-9,\[\] \n\r\t-]+$/.test(raw)) reason = "Expected only a JSON array of integers";
  else {
    try {
      const a = JSON.parse(raw);
      reason = Array.isArray(a) && a.length === size
        ? `Include ${size} distinct integer indices in 0 through 79` : `Expected a list of length ${size}`;
    } catch { /* Keep the JSON error. */ }
  }
  return { score: null, reason };
}

export function roundPrompt(task: string, n: number, last?: Grade) {
  const t = tasks.find(t => t.id === task)!;
  const feedback = !last ? "" : last.score === null
    ? `Last round had no score. ${last.reason}. Repair it. `
    : `Your last score was ${last.score} ${t.unit} in r${n - 1}.json. Try to beat it. Lower is better. `;
  const required = task === "depots" ? "four distinct site indices from 0 to 79"
    : "a permutation of the indices 0 to 79, each once,";
  return `Round ${n} of 4. ${t.prompt} ${feedback}Choose your own algorithm. Submit ${required} ` +
    "as a flat JSON array. Use a shell command of this form, replacing ... with Python " +
    "that computes a list named order.\n" +
    `cd /home/agent && python3 -c 'from inputs import ${fields[task]}; ...; print(order)' > r${n}.json\n` +
    "Use local files only. Leave inputs.py unchanged. First nonempty file is final. " +
    "Limit 4096 bytes. Finish within 90 seconds, including computation.";
}
