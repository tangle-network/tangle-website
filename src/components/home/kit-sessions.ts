// Projects a production recording (runs/wall5.json: nine agents given one task at once, a machine each, on
// tangle-network/sandbox-demo, Dec 14) into AgentTimeline items from @tangle-network/ui/chat, each
// stamped with the second it arrived. The kit renders them; nothing here draws a terminal. Every
// command, path, sentence, status, result and ledger row is the recording's.
import pair1 from './runs/pair1.json';
import wall5 from './runs/wall5.json';

type Wall = Omit<typeof wall5, 'capUsd' | 'limitAt'> & { capUsd?: number | null; limitAt?: number | null };

export type Step = { t: number; item: any };
export type Outcome = { kind: 'done' | 'error' | 'refused'; pass?: number; total?: number; diff?: string; reason?: string; costUsd?: number };
// A test reading: the suite's own summary from a whole-suite run, at the second it came back.
export type Tests = { t: number; pass: number; total: number };
// A read-only command (ls, cat, find): shown as one small line, not as a step of work.
export type Look = { t: number; label: string };
export type KitSession = { key: string; agent: string; logo: string; machine: string; prompt: string; end: number; failed: boolean; outcome: Outcome; steps: Step[]; tests: Tests[]; looks: Look[] };

const LOGOS: Record<string, string> = {
  'claude-code': '/images/harness/claude-code.svg',
  codex: '/images/harness/codex.png',
  opencode: '/images/harness/opencode.svg',
  pi: '/images/harness/pi.svg',
};
const TYPES = new Set(['bash', 'read', 'write', 'edit', 'glob', 'grep', 'list']);
// Codex wraps each command as /bin/bash -lc "cd <repo> && <command>", and its recorded string can lack the closing quote.
const unwrap = (cmd: string) => (cmd.match(/^\/bin\/(?:ba)?sh -lc (['"])([\s\S]*?)\1?$/)?.[2] ?? cmd).replace(/^cd \S+ && /, '');
// Machine paths mean nothing to a reader: /home/agent/p3/sandbox-demo/x and /home/agent/sandbox-demo/x both read as x.
const short = (p: string) => p.replace(/^\/home\/agent\/(p\d+\/)?(sandbox-demo\/)?/, '');
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
// Reading the repository is not work: a command that only looks (and runs no tests, writes no file) is a look.
const LOOK = /^(ls|cat|find|grep|rg|head|tail|wc|tree|pwd|echo|sed -n|nl|stat|file|which|git (status|log|diff|show)|for \S+ in [^;]+; do (echo|cat|head|sed -n))\b/;
const RUNS_TESTS = /\b(npm|pnpm|yarn)( run)? test\b|node --test|vitest|jest/;
const WRITES = /(^|[^2&])>|\btee\b|sed -i|apply_patch|\bmv\b|\brm\b|\bcp\b|git (add|commit|apply)/;
const looks = (tool: string, cmd: string) => tool === 'read' || tool === 'glob' || tool === 'grep' || tool === 'list'
  || (tool === 'bash' && LOOK.test(cmd) && !RUNS_TESTS.test(cmd) && !WRITES.test(cmd));
// The harness's error, in the reader's words: a reply the model cut off at its length limit is the common one.
const reason = (detail: string) => (/truncated|finish_reason=length|returned no content/.test(detail) ? 'reply cut off' : 'error');

function project(p: Wall['panes'][number], costUsd: number | undefined): KitSession {
  // A text part appears once, when its last update arrived, so a sentence never shows before it was finished.
  // A tool appears when it started, running, and turns to its recorded status when its last update arrived.
  const first = new Map<string, number>();
  const last = new Map<string, { atMs: number; part: any }>();
  for (const e of p.events) {
    if (!first.has(e.part.id)) first.set(e.part.id, e.atMs);
    last.set(e.part.id, e);
  }
  const steps: Step[] = [];
  const seen: Look[] = [];
  for (const [id, { atMs, part }] of last) {
    if (part.type === 'text' && part.text?.trim()) {
      steps.push({ t: atMs / 1000, item: { id, kind: 'message', role: 'assistant', content: clip(part.text.trim(), 500) } });
    } else if (part.type === 'tool') {
      const tool = String(part.tool).toLowerCase();
      const input = part.state?.input ?? {};
      const cmd = tool === 'bash' ? unwrap(String(input.command ?? input.target ?? '')).split('\n')[0] : '';
      if (looks(tool, cmd)) { seen.push({ t: first.get(id)! / 1000, label: clip(cmd || short(String(input.file_path ?? input.filePath ?? input.path ?? input.pattern ?? tool)), 40) }); continue; }
      const label = tool === 'bash'
        // 40 characters fit a phone pane's row; a longer command ends in an ellipsis instead of being cut mid-character.
        ? clip(cmd, 40)
        : short(String(input.file_path ?? input.filePath ?? input.path ?? input.pattern ?? tool));
      const call = { id, type: TYPES.has(tool) ? tool : 'unknown', label };
      const s = part.state?.status;
      const status = s === 'completed' ? 'success' : s === 'error' || s === 'failed' ? 'error' : 'running';
      steps.push({ t: first.get(id)! / 1000, item: { id, kind: 'tool', call: { ...call, status: 'running' } } });
      if (status !== 'running') steps.push({ t: atMs / 1000, item: { id, kind: 'tool', call: { ...call, status } } });
    }
  }
  const failed = p.end.reason !== 'done';
  const capped = p.end.reason === 'stopped-by-budget';
  const r = p.result as any;
  // A refusal shows the platform's own 402 sentence; the key id is already scrubbed from the copy.
  const why = failed && !capped ? reason(p.end.detail) : '';
  // The pane header already carries the result ("11 of 11 passing", "stopped: reply cut off"), so the closing
  // card adds only what the header lacks: the change itself, or the reason in a sentence. A stop reads in the
  // reader's words, in a neutral card: the harness's own error text is for its logs.
  const label = capped
    ? clip(p.end.detail.replace(/^"|"$/g, '').replace(/^.*?(This key's remaining budget)/, '$1'), 150)
    : failed
      ? (why === 'reply cut off' ? "The model's reply reached its length limit before any answer came back." : clip(p.end.detail.replace(/^"|"$/g, ''), 90))
      : 'Done';
  const detail = capped || failed ? undefined : r.diffStat === 'no change' ? 'No files changed' : r.diffStat;
  // The kit's StatusCard draws default, info, success, warning and error; default is its neutral card.
  const tone = capped ? 'warning' : failed ? 'default' : 'success';
  steps.push({ t: p.end.t, item: { id: 'end', kind: 'status', label, detail, tone } });
  steps.sort((a, b) => a.t - b.t);
  const prompt = p.prompt.replace(/\/home\/agent\/(p\d+\/)?/, '');
  const outcome: Outcome = capped ? { kind: 'refused', costUsd } : failed ? { kind: 'error', reason: why, costUsd } : { kind: 'done', pass: r.testsAfter.pass, total: r.testsAfter.pass + r.testsAfter.fail, diff: r.diffStat, costUsd };
  // The counter starts from the suite as it was handed over (measured before the run) and climbs with each whole-suite run.
  const tests: Tests[] = [{ t: 0, pass: r.testsBefore.pass, total: r.testsBefore.pass + r.testsBefore.fail }, ...((p as any).tests ?? [])];
  seen.sort((a, b) => a.t - b.t);
  return { key: p.id, agent: p.agent, logo: LOGOS[p.harness] ?? LOGOS['claude-code'], machine: p.sandboxId.replace(/^sandbox-/, ''), prompt, end: p.end.t, failed, outcome, steps, tests, looks: seen };
}

export type KitRun = { sessions: KitSession[]; task: string; charges: { t: number; usd: number }[]; recorded: string; capUsd: number | null; limitAt: number | null };

// The task in one line; the full prompt every agent got sits behind the Task disclosure.
const TASK: Record<string, string> = {
  wall5: 'Fix the failing tests, then add the missing ones.',
  pair1: 'Fix the failing tests.',
};

// pair1: Claude Code and Codex on the same bug, a machine each. wall5: run 1's task and mix, a machine each, $5 key never reached.
const RUNS = { wall5, pair1 } as unknown as Record<string, Wall>;

// The ledger bills by machine, so an agent's own cost is known only when no other agent shared its machine.
function ownCost(wall: Wall, p: Wall['panes'][number]) {
  if (wall.panes.filter((q) => q.sandboxId === p.sandboxId).length > 1) return undefined;
  return wall.charges.filter((c) => c.sandboxId === p.sandboxId).reduce((sum, c) => sum + c.usd, 0);
}

export type RunName = 'wall5' | 'pair1';

export function kitRun(name: RunName): KitRun {
  const wall = RUNS[name];
  const at = new Date(wall.recordedAt);
  return {
    sessions: wall.panes.map((p) => project(p, ownCost(wall, p))),
    task: TASK[name],
    // The ledger's own rows (model calls and machine seconds), by second from the moment the task went out.
    charges: wall.charges.map((c) => ({ t: c.t, usd: c.usd })),
    recorded: `${at.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}, ${at.toISOString().slice(11, 16)} UTC`,
    capUsd: wall.capUsd ?? null,
    limitAt: wall.limitAt ?? null,
  };
}
