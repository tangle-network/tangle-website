/** Offline check of the TypeScript prompt builder, grader, gate and live plan. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { checkPilots, gradeDecision, message, planClimb, repository, rounds, type Turn } from "./tasks.mts";

const data = new URL("../../../src/data/harness-benchmark/climb/", import.meta.url);
const load = (file: string) => readFileSync(new URL(file, data), "utf8");
const rows = (file: string) => load(file).trimEnd().split("\n").map(line => JSON.parse(line));
const records = rows("records.jsonl");
const measurements = records.filter(r => r.phase === "measurement" || r.phase === "slice");
const examples = rows("examples.jsonl").filter(e => e.kind === "example").map(e => e.record);
const [pilot, ...waves] = planClimb(["fleet"]);
assert.equal(pilot.length, 15);
const gates = records.filter(r => r.wave === "tune03");
checkPilots(gates, new Map(gates.map(r => [r.id, r.turns])));
assert.throws(() => checkPilots(gates, new Map()), /Insufficient headroom/);
assert.deepEqual(waves.map(w => w.length), [132, 132, 132]);
const routed = waves.flat().map(j => j.id).sort();
const admitted = measurements.filter(r => r.turns.length &&
  ["audio", "bakery", "paced-traffic"].includes(r.wave.replace(/^fill-/, "")));
assert.deepEqual(admitted.map(r => r.id.replace(/^fill-/, "")).sort(), routed);

let prompts = 0, grades = 0;
for (const r of [...records, ...examples]) {
  if (!r.turns.length) continue;
  assert.equal(r.repository, repository);
  assert.equal(r.turns.length, rounds);
  const history: Turn[] = [];
  for (const t of r.turns) {
    const ref = r.id + "/" + t.round;
    if (!["tune01", "tune02"].includes(r.wave) && r.format !== "native") {
      assert.equal(message(r, history), t.prompt, ref);
      prompts++;
    }
    const actual = gradeDecision(r.task, t.output);
    assert.equal(actual.score, t.score, ref);
    assert.equal(t.read_error ?? actual.feedback, t.feedback, ref);
    grades++;
    history.push(t);
  }
}
for (const t of rows("late.jsonl")) {
  assert.deepEqual(gradeDecision(t.task, t.output), { score: t.score, feedback: t.feedback });
  grades++;
}
const replay = JSON.parse(load("replay.json"));
assert.equal(grades, replay.rows);
const fixtures = JSON.parse(load("fixtures.json"));
for (const task of Object.keys(fixtures)) {
  const { rejected, ...valid } = fixtures[task];
  for (const sample of Object.values(valid) as Turn[]) {
    assert.deepEqual(gradeDecision(task, sample.output), {score: sample.score, feedback: sample.feedback});
  }
  for (const raw of rejected) assert.equal(gradeDecision(task, raw).score, null);
}
console.log(JSON.stringify({ assignments: routed.length, prompts, grades, fixtures: Object.keys(fixtures) }));
