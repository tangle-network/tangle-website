import { createHash } from "node:crypto";
import { mkdirSync, renameSync, writeFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import type { Sandbox, SandboxInstance, BackendConfig } from "@tangle-network/sandbox";
import { grade, init, repo, type Job } from "./workload.mts";

const now = () => new Date().toISOString();

function failure(error: unknown) {
  const e = error as { code?: unknown; status?: unknown; name?: unknown };
  return {
    name: typeof e?.name === "string" && /^[a-zA-Z]{1,48}$/.test(e.name) ? e.name : "Error",
    code: typeof e?.code === "string" && /^[A-Z0-9_:]{1,96}$/.test(e.code) ? e.code : undefined,
    status: typeof e?.status === "number" ? e.status : undefined,
  };
}
const out = `dispatch-${Date.now()}`;
const cap = { maxSpendUsd: 0.08, maxLifetimeSeconds: 1200, ephemeral: true };
const check = "Run exactly one shell command: printf 7429 > /home/agent/receipt.txt . Then answer only 7429.";
type RecordData = Record<string, unknown>;

function save(id: string, data: RecordData) {
  writeFileSync(`${out}/${id}.part`, JSON.stringify(data, null, 2) + "\n");
  renameSync(`${out}/${id}.part`, `${out}/${id}.json`);
}

function route(job: Job) {
  const { row, harness, model } = job;
  const type = harness as BackendConfig["type"];
  const profile = { name: "dispatch", harness: harness as NonNullable<BackendConfig["profile"]>["harness"], model: { default: model } };
  if (harness === "codex") {
    const name = "CODEX_LOGIN_" + row.slice(-1).toUpperCase();
    const { account, format, secretEnv } = JSON.parse(process.env[name] ?? "{}");
    if (!account || !secretEnv || format !== "bundle") throw new Error("Expected a ChatGPT login reference");
    const backend: BackendConfig = { type, model: { cliAuth: { account, format, secretEnv } },
      profile: { ...profile, model: { default: model, provider: "openai",
        metadata: { credentialSource: "subscription" } } } };
    return { backend, secrets: [secretEnv] };
  }
  const apiKeyEnv = process.env.ROUTER_FREE_SECRET;
  if (!apiKeyEnv || !model.endsWith(":free")) throw new Error("Expected a free Router model and secret reference");
  const backend: BackendConfig = { type, profile,
    model: { model, apiKeyEnv, baseUrl: "https://router.tangle.tools/v1" } };
  return { backend, secrets: [apiKeyEnv] };
}

async function capture(box: SandboxInstance, job: Job, message: string, n: number) {
  const file = n ? `r${n}.json` : "receipt.txt";
  const sessionId = `dispatch-${n || 1}`;
  const override = ["factory-droids", "grok"].includes(job.harness);
  let execution: string | undefined, model: string | undefined, raw: string | undefined;
  let cost: number | null = null;
  const meta: RecordData = {};
  let reading = false, finished = false;
  const inspect = async () => {
    if (raw !== undefined || reading) return;
    reading = true;
    try {
      const r = await box.exec(`cd /home/agent || exit 2
test -s ${file} && test -f ${file} && ! test -L ${file} || exit 4
head -c 4097 ${file}`, { timeoutMs: 6000 });
      if (r.exitCode === 4) return;
      if (r.exitCode) throw new Error("Unable to read submission");
      if (r.stdout) {
        raw = r.stdout;
        meta.submitted = now();
        if (execution && !finished) {
          try { await box.session(sessionId).interrupt({ executionId: execution }); }
          catch { meta.interrupt_error = true; }
        }
      }
    } finally { reading = false; }
  };
  const watch = await box.fs.watchDir("/home/agent", async e => {
    if (e.name.split("/").at(-1) === file && e.type !== "remove")
      await inspect().catch(() => { meta.read_retry = true; });
  }, { timeoutMs: 0 }).catch(() => undefined);
  const poll = setInterval(() => {
    void inspect().catch(() => { meta.read_retry = true; });
  }, watch ? 30000 : 10000);
  const started = now();
  try {
    for await (const { type, data } of box.streamPrompt(message, {
      sessionId, meterCompute: true, timeoutMs: n ? 90000 : 32000,
      backend: override ? route(job).backend : undefined,
    })) {
      if (type === "execution.started") {
        execution = String(data.executionId);
        meta.admitted = now();
        if (typeof data.effectiveBackend?.model === "string") model = data.effectiveBackend.model;
      } else if (type === "compute.cost" && typeof data.computeCostUsd === "number") {
        cost = data.computeCostUsd;
      } else if (type === "done") {
        finished = true;
        meta.done = now();
        meta.end_reason = data.reason;
      }
    }
  } catch (error) { meta.stream_error = failure(error); }
  finally {
    finished = true;
    clearInterval(poll);
    await watch?.stop();
  }
  const end = now();
  while (reading) await sleep(50);
  await inspect().catch(() => { meta.read_error = true; });
  if (raw !== undefined) {
    meta.sha256 = createHash("sha256").update(raw).digest("hex");
    if (/^[0-9,\[\] \n\r\t-]+$/.test(raw)) meta.output = raw;
    else meta.withheld = "non-numeric content";
  }
  const answer = n ? grade(job.task, raw) : { score: null, reason: null };
  return { ...meta, ...answer, round: n, prompt: message, execution, model,
    file_verified: n ? undefined : raw?.trim() === "7429", started, finished: end,
    seconds: (Date.parse(end) - Date.parse(started)) / 1000, cost_usd: cost };
}

export function submit(box: SandboxInstance, job: Job, n: number, message: string) {
  return capture(box, job, message, n);
}

export async function withBox(api: Sandbox, job: Job, probe: boolean,
  play: (box: SandboxInstance, log: (turn: RecordData) => void) => Promise<void>) {
  const id = probe ? `probe-${job.row}` : job.id;
  const config = route(job);
  const turns: RecordData[] = [];
  const record: RecordData = { ...job, id, start: now(), max_spend_usd: cap.maxSpendUsd, turns,
    probe: probe ? undefined : `probe-${job.row}.json` };
  const log = (turn: RecordData) => { turns.push(turn); save(id, record); };
  let box: SandboxInstance | undefined;
  try {
    box = await api.create({ ...cap, ...config, name: `dispatch-${id}` });
    record.sandbox = box.id;
    record.region = /^sandbox-[0-9a-f]+$/.test(box.id) ? "eu1" : box.id.split("-").at(-2);
    record.ready = now();
    const names = box.createReceipt()?.injectedSecrets;
    record.grant = names?.length === 1 && names[0] === config.secrets[0];
    save(id, record);
    if (!record.grant) throw new Error("Unconfirmed secret grant");
    const r = await box.exec(init);
    if (r.exitCode || r.stdout.trim() !== `${repo}\ninputs.py`) throw new Error("Unexpected workload");
    record.repository = repo;
    if (probe) {
      const receipt = await capture(box, job, check, 0);
      log(receipt);
      if (!receipt.execution || !receipt.file_verified ||
          (receipt.model ?? (job.harness === "codex" ? job.model : null)) !== job.model)
        throw new Error("Model probe failed");
    } else await play(box, log);
  } catch (error) {
    record.failed = true;
    record.failure = failure(error);
    throw new Error(`Assignment ${id} failed`);
  } finally {
    let state: string | undefined;
    if (box) {
      for (let i = 0; i < 4; ++i) {
        try {
          if (i === 0 || (await api.get(box.id))?.status !== "deleted") await box.delete();
          state = (await api.get(box.id))?.status;
          if (state === "deleted") break;
        } catch { /* Try the same sandbox ID again. */ }
        await sleep(1000 * (i + 1));
      }
      record.cleanup = { id: box.id, state, checked: now() };
    }
    record.end = now();
    save(id, record);
    if (box && state !== "deleted") throw new Error(`Check cleanup for ${box.id}`);
  }
}

export async function qualify(api: Sandbox, waves: Job[][]) {
  mkdirSync(out, { mode: 0o700 });
  const agents = new Map(waves.flat().map(j => [j.row, j]));
  const seats = [...agents.values()].filter(j => j.harness === "codex")
    .map(j => route(j).backend.model?.cliAuth?.account);
  if (seats.length !== new Set(seats).size) throw new Error("Use distinct ChatGPT accounts");
  for (const job of agents.values()) await withBox(api, job, true, async () => {});
}

// Queue creates in pairs. Every initialized box waits for the last pair, or nine minutes.
export async function stage(api: Sandbox, jobs: Job[],
  play: (box: SandboxInstance, job: Job, log: (turn: RecordData) => void) => Promise<void>) {
  let release!: () => void;
  const barrier = new Promise<void>(resolve => { release = resolve; });
  const timer = setTimeout(release, 540000);
  const workers: Promise<void>[] = [];
  let failed = false;
  for (let i = 0; i < jobs.length; i += 2) {
    await Promise.all(jobs.slice(i, i + 2).map(job => new Promise<void>(ready => {
      workers.push(withBox(api, job, false, async (box, log) => {
        ready();
        await barrier;
        await play(box, job, log);
      }).catch(() => { failed = true; }).finally(ready));
    })));
  }
  clearTimeout(timer);
  release();
  await Promise.all(workers);
  if (failed) throw new Error(`Check assignment records in ${out}`);
}
