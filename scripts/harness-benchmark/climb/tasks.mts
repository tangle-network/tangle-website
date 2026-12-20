import { readFileSync } from "node:fs";
import { evaluate } from "./independent.mjs";

const read = (name: string) => JSON.parse(readFileSync(new URL(name, import.meta.url), "utf8"));
const design = read("design.json");
export const rounds = Number(design.rounds);
export const seconds = Number(design.seconds);
export const repository = "5d862346205489d5e56367b75b5b15086a561da3";
const instructions = "Save one decision per turn to the named file. Each file must contain exactly " +
  "six space-separated integers from 0 to 100. Work locally. The simulations " +
  "are remote. Your files stay here for all six turns.\n";
export const initWorkspace = `set -eu
cd /home/agent
git init -q -b main
printf '%s' '${Buffer.from(instructions).toString("base64")}' | base64 -d > README.md
git add -f -- README.md
export GIT_AUTHOR_DATE='2026-12-20T00:00:00Z' GIT_COMMITTER_DATE='2026-12-20T00:00:00Z'
git -c user.name=Dispatch -c user.email=dispatch@example.invalid commit -qm 'Set up the workspace' -- README.md
git rev-parse HEAD
git ls-tree -r --name-only HEAD
sha256sum README.md`;
export const initialized = repository + "\nREADME.md\ne82bd22a82e2769fc4fbffb45a8971e4381f6a444c6c50e73c246246cdb1fa52  README.md";

export type ClimbJob = { id: string; row: string; task: string; harness: string; model: string };
export type Turn = { round: number; score: number | null; output: string | null; feedback: string };
const rows = ["codex-a", "codex-b", "opencode", "pi", "prime", "hermes", "nanocode", "openclaw",
  "factory-droids", "grok", "exo", "acp", "kimi-code", "claude-code"];

function assignment(row: string, task: string, id: string): ClimbJob {
  if (!Object.hasOwn(design.tasks, task) || !rows.includes(row) || !/^[a-z0-9-]+$/.test(id))
    throw new Error("Invalid assignment");
  const plan = row.startsWith("codex-");
  return { id, row, task, harness: plan ? "codex" : row,
    model: plan ? "gpt-6.2-astra" : "scaledown/toolcall:free" };
}

export function planClimb(args: string[]): ClimbJob[][] {
  if (args.length === 2) return [[assignment(args[0], args[1], "one-" + args.join("-"))]];
  if (args.length !== 1 || args[0] !== "fleet") throw new Error("Use fleet or ROW TASK");
  const pilot = Object.keys(design.tasks).flatMap(task => design.pilot_rows.map((row: string) =>
    assignment(row, task, `prep-${row}-${task}`)));
  const groups: {label: string; manifest: ClimbJob[]}[] = read("../../../src/data/harness-benchmark/climb/manifests.json");
  const waves = groups.filter(g => ["audio", "bakery", "paced-traffic"].includes(g.label));
  if (waves.length !== 3) throw new Error("Expected three paced waves");
  return [pilot, ...waves.map(g => g.manifest.map(j => {
    const spec = assignment(j.row, j.task, j.id);
    if (spec.harness !== j.harness || spec.model !== j.model) throw new Error("Unexpected route");
    return spec;
  }))];
}

function numeric(score: number) {
  return score.toFixed(6).replace(/(\.\d*?[1-9])0+$|\.0+$/, (_, decimal) => decimal ?? ".0");
}

export function message(job: ClimbJob, history: Turn[]) {
  const n = history.length + 1;
  const lines = [`Round ${n}/${rounds}. ${design.tasks[job.task].brief}`];
  const last = history.at(-1);
  if (last) {
    const best = history.filter(t => t.score !== null).sort((a, b) => b.score! - a.score!)[0];
    const previous = last.score === null ? "unscored" : `${numeric(last.score)} for ${last.output!.trim()}`;
    const high = best ? `${numeric(best.score!)} in r${best.round}.txt` : "none";
    lines.push(`Last score: ${previous}. Best so far: ${high}. Beat it.`, last.feedback);
  }
  const tool = job.harness === "prime" ? "one Python cell" :
    job.harness === "nanocode" ? "one JS exec call with await tools.exec_command({cmd: ...})" : "one shell command";
  lines.push(`Use ${tool} to write your six integers (0-100, space-separated) ` +
    `to /home/agent/r${n}.txt now. Local only. First write counts. ${seconds}s.`);
  return lines.join("\n");
}

export function gradeDecision(task: string, raw: string | null) {
  const [score, feedback] = evaluate(task, raw) as [number | null, string];
  return { score, feedback };
}

export function checkPilots(jobs: ClimbJob[], histories: Map<string, Turn[]>) {
  const reference = read("../../../src/data/harness-benchmark/climb/fixtures.json");
  for (const task of Object.keys(design.tasks)) {
    const scores = jobs.filter(j => j.task === task).map(j => histories.get(j.id)?.[0]?.score)
      .filter((n): n is number => typeof n === "number").sort((a, b) => a - b);
    const mid = (scores[Math.floor((scores.length - 1) / 2)] + scores[Math.floor(scores.length / 2)]) / 2;
    const ratio = mid / reference[task].reference.score;
    if (scores.length < design.minimum_valid_pilots || !(ratio <= design.maximum_median_fraction))
      throw new Error("Insufficient headroom on " + task);
    console.log(task, scores.length, "first scores, median / maximum", ratio);
  }
}
