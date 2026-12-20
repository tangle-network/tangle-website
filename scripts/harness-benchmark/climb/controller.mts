import { createHash } from "node:crypto";
import { mkdirSync, renameSync, writeFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import type { Sandbox, SandboxInstance, BackendConfig } from "@tangle-network/sandbox";
import { gradeDecision, initWorkspace, initialized, repository, seconds, type ClimbJob, type Turn } from "./tasks.mts";

const now = () => new Date().toISOString();
const out = `decisions-${Date.now()}`;
const cap = { maxSpendUsd: 0.08, maxLifetimeSeconds: 2400, ephemeral: true };
const overrides = new Set(["factory-droids", "grok", "exo", "acp", "kimi-code", "claude-code"]);
const receipt = "Run one shell command: echo 7429 > /home/agent/receipt.txt\nStop.";
type Fields = Record<string, unknown>;
type Observed = Turn & Fields;

function save(id: string, data: Fields) {
  writeFileSync(`${out}/${id}.part`, JSON.stringify(data, null, 2) + "\n", { mode: 0o600 });
  renameSync(`${out}/${id}.part`, `${out}/${id}.json`);
}

function route({ row, harness, model }: ClimbJob) {
  const type = harness as BackendConfig["type"];
  const profile = { name: "dispatch", harness: harness as NonNullable<BackendConfig["profile"]>["harness"],
    model: { default: model } };
  if (harness === "codex") {
    const { account, format, secretEnv } = JSON.parse(process.env["CODEX_LOGIN_" + row.slice(-1).toUpperCase()] ?? "{}");
    if (!account || format !== "bundle" || !secretEnv) throw new Error("Missing ChatGPT login reference");
    const backend: BackendConfig = { type, model: { cliAuth: { account, format, secretEnv } },
      profile: { ...profile, model: { default: model, provider: "openai",
        metadata: { credentialSource: "subscription" } } } };
    return { backend, secrets: [secretEnv] };
  }
  const apiKeyEnv = process.env.ROUTER_FREE_SECRET;
  if (!apiKeyEnv || !model.endsWith(":free")) throw new Error("Missing free-only Router reference");
  const backend: BackendConfig = { type, profile,
    model: { model, apiKeyEnv, baseUrl: "https://router.tangle.tools/v1" } };
  return { backend, secrets: [apiKeyEnv] };
}

async function capture(box: SandboxInstance, job: ClimbJob, n: number, prompt: string): Promise<Observed> {
  const sessionId = `dispatch-${n || 1}`;
  const file = n ? `r${n}.txt` : "receipt.txt";
  const meta: Fields = {};
  let execution: string | undefined, model: string | undefined, raw: string | null = null;
  let reading = false, finished = false, events = 0;
  let cost: number | null = null;
  const inspect = async () => {
    if (reading || raw !== null) return;
    reading = true;
    try {
      const r = await box.exec(`cd /home/agent || exit 2
test -s ${file} && test -f ${file} && ! test -L ${file} || exit 4
head -c 129 ${file}`, { timeoutMs: 8000 });
      if (r.exitCode === 4) return;
      if (r.exitCode) throw new Error("Read failed");
      if (!r.stdout) return;
      raw = r.stdout;
      meta.submitted = now();
      meta.sha256 = createHash("sha256").update(r.stdout).digest("hex");
      if (execution && !finished) {
        try { await box.session(sessionId).interrupt({ executionId: execution }); }
        catch { meta.interrupt_error = true; }
      }
    } finally { reading = false; }
  };
  const check = () => inspect().catch(() => { meta.read_retry = true; });
  const watch = await box.fs.watchDir("/home/agent", async e => {
    if (e.name.split("/").at(-1) === file && e.type !== "remove") await check();
  }, {timeoutMs: 0}).catch(() => undefined);
  const timer = setInterval(() => { void check(); }, watch ? 12000 : 6000);
  const started = now();
  try {
    for await (const {type, data} of box.streamPrompt(prompt, {
      sessionId, meterCompute: true, timeoutMs: (n ? seconds : 40) * 1000,
      backend: overrides.has(job.harness) ? route(job).backend : undefined,
    })) {
      ++events;
      if (type === "execution.started") {
        execution = String(data.executionId);
        meta.admitted = now();
        meta.backend = data.backendType;
        if (typeof data.effectiveBackend?.model === "string") model = data.effectiveBackend.model;
      } else if (type === "compute.cost" && typeof data.computeCostUsd === "number") {
        cost = data.computeCostUsd;
      } else if (type === "done") {
        finished = true;
        meta.done = now();
        meta.end_reason = data.reason;
      }
    }
  } catch (error) {
    const e = error as { code?: string; status?: number; retryAfterMs?: number };
    meta.stream_status = e.status;
    meta.refused = events === 0 && e.status === 429 && e.code === "RATE_LIMIT_EXCEEDED";
    meta.wait_ms = e.retryAfterMs;
  } finally {
    finished = true;
    clearInterval(timer);
    await watch?.stop().catch(() => { meta.watch_stop_error = true; });
  }
  const end = now();
  while (reading) await sleep(50);
  if (!meta.refused) {
    for (let i = 0; i < 6; ++i) {
      try { await inspect(); break; }
      catch { if (i === 5) meta.read_error = true; else await sleep(1000 * 2 ** i); }
    }
  }
  const result = n ? gradeDecision(job.task, raw) : {score: null, feedback: ""};
  return { ...meta, ...result, round: n, prompt, session: sessionId, execution, output: raw,
    effective: {model}, started, finished: end, seconds: (Date.parse(end) - Date.parse(started)) / 1000, cost_usd: cost };
}

export async function submitDecision(box: SandboxInstance, job: ClimbJob, n: number, prompt: string): Promise<Observed> {
  const refusals = [];
  for (let i = 0; ; ++i) {
    const t = await capture(box, job, n, prompt);
    if (!t.refused || t.output !== null || i === 3) return { ...t, refusals };
    const wait = Math.max(10000 * 2 ** i, Number(t.wait_ms ?? 0));
    refusals.push({start: t.started, end: t.finished, status: 429, wait_ms: wait});
    await sleep(wait);
  }
}

type Play = (box: SandboxInstance, job: ClimbJob, log: (turn: Observed) => void) => Promise<void>;
async function withBox(api: Sandbox, job: ClimbJob, play?: Play) {
  const id = play ? job.id : `probe-${job.row}`;
  const config = route(job);
  const turns: Observed[] = [];
  const data: Fields = { ...job, id, start: now(), max_spend_usd: cap.maxSpendUsd, turns,
    probe: play ? `probe-${job.row}.json` : undefined };
  const log = (t: Observed) => {
    turns.push(t);
    save(id, data);
    if (t.execution && (t.backend !== job.harness || (t.effective as Fields).model !== job.model))
      throw new Error("Route mismatch");
  };
  let box: SandboxInstance | undefined;
  try {
    box = await api.create({ ...config, ...cap, name: `music-${id}` });
    data.sandbox = box.id;
    data.ready = now();
    data.region = /^sandbox-[0-9a-f]+$/.test(box.id) ? "eu1" : box.id.split("-").at(-2);
    const names = box.createReceipt()?.injectedSecrets;
    data.grant = names?.length === 1 && names[0] === config.secrets[0];
    save(id, data);
    if (!data.grant) throw new Error("Unconfirmed grant");
    const r = await box.exec(initWorkspace);
    if (r.exitCode || r.stdout.trim() !== initialized) throw new Error("Unexpected repository");
    data.repository = repository;
    if (play) await play(box, job, log);
    else {
      const t = await submitDecision(box, job, 0, receipt);
      log(t);
      if (!t.execution || t.output?.trim() !== "7429") throw new Error("Missing receipt");
    }
  } catch {
    data.failed = true;
    throw new Error(`Check ${out}/${id}.json`);
  } finally {
    let state: string | undefined;
    if (box) {
      for (let i = 0; i < 4; ++i) {
        try {
          if (!i || (await api.get(box.id))?.status !== "deleted") await box.delete();
          state = (await api.get(box.id))?.status;
          if (state === "deleted") break;
        } catch { data.cleanup_retry = true; }
        await sleep(1000 * (i + 1));
      }
      data.cleanup = { id: box.id, state, checked: now() };
    }
    data.end = now();
    save(id, data);
    if (box && state !== "deleted") throw new Error(`Check cleanup for ${box.id}`);
  }
}

export async function probeClimbRoutes(api: Sandbox, waves: ClimbJob[][]) {
  mkdirSync(out, {mode: 0o700});
  const agents = new Map(waves.flat().map(j => [j.row, j]));
  const accounts = [...agents.values()].filter(j => j.harness === "codex")
    .map(j => route(j).backend.model?.cliAuth?.account);
  if (new Set(accounts).size !== accounts.length) throw new Error("Use distinct ChatGPT accounts");
  for (const job of agents.values()) await withBox(api, job);
  console.log(out);
}

export async function stageClimb(api: Sandbox, jobs: ClimbJob[], play: Play) {
  let open!: () => void, failed = false;
  const barrier = new Promise<void>(resolve => { open = resolve; });
  const timer = setTimeout(open, 480000);
  const workers: Promise<void>[] = [];
  for (let i = 0; i < jobs.length; i += 3) {
    await Promise.all(jobs.slice(i, i + 3).map(job => new Promise<void>(ready => {
      workers.push(withBox(api, job, async (box, j, log) => {
        ready();
        await barrier;
        await play(box, j, log);
      }).catch(() => { failed = true; }).finally(ready));
    })));
  }
  clearTimeout(timer);
  open();
  await Promise.all(workers);
  if (failed) throw new Error(`Check receipts under ${out}`);
}
