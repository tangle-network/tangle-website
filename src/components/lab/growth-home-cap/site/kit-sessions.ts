// Projects growth-publish's wall recording (wall2/wall2.json: nine agents given one task at once on
// tangle-network/sandbox-demo, Dec 14) into AgentTimeline items from @tangle-network/ui/chat, each
// stamped with the second it arrived. The kit renders them; nothing here draws a terminal. Every
// command, path, sentence, status, result and ledger row is the recording's.
import wall2 from './wall2/wall2.json';
import pair1 from './pair1/pair1.json';
import wall5 from './wall5/wall5.json';

type Wall = Omit<typeof wall2, 'capUsd' | 'limitAt'> & { capUsd?: number | null; limitAt?: number | null };

export type Step = { t: number; item: any };
export type Outcome = { kind: 'done' | 'error' | 'refused'; before?: number; after?: number; failing?: number; diff?: string; costUsd?: number };
export type KitSession = { key: string; agent: string; logo: string; machine: string; prompt: string; end: number; failed: boolean; outcome: Outcome; steps: Step[] };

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
  for (const [id, { atMs, part }] of last) {
    if (part.type === 'text' && part.text?.trim()) {
      steps.push({ t: atMs / 1000, item: { id, kind: 'message', role: 'assistant', content: clip(part.text.trim(), 500) } });
    } else if (part.type === 'tool') {
      const tool = String(part.tool).toLowerCase();
      const input = part.state?.input ?? {};
      const label = tool === 'bash'
        // 40 characters fit a phone pane's row; a longer command ends in an ellipsis instead of being cut mid-character.
        ? clip(unwrap(String(input.command ?? input.target ?? '')).split('\n')[0], 40)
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
  const detail = failed
    ? clip(p.end.detail.replace(/^"|"$/g, '').replace(/^.*?(This key's remaining budget)/, '$1'), capped ? 150 : 90)
    : `tests ${r.testsBefore.pass} → ${r.testsAfter.pass} passing, ${r.testsAfter.fail} failing · ${r.diffStat}`;
  const label = capped ? 'Refused at the limit' : failed ? 'Stopped with an error' : 'Done';
  const tone = capped ? 'warning' : failed ? 'error' : 'success';
  steps.push({ t: p.end.t, item: { id: 'end', kind: 'status', label, detail, tone } });
  steps.sort((a, b) => a.t - b.t);
  const prompt = p.prompt.replace(/\/home\/agent\/(p\d+\/)?/, '');
  const outcome: Outcome = capped ? { kind: 'refused', costUsd } : failed ? { kind: 'error', costUsd } : { kind: 'done', before: r.testsBefore.pass, after: r.testsAfter.pass, failing: r.testsAfter.fail, diff: r.diffStat, costUsd };
  return { key: p.id, agent: p.agent, logo: LOGOS[p.harness] ?? LOGOS['claude-code'], machine: p.sandboxId.replace(/^sandbox-/, ''), prompt, end: p.end.t, failed, outcome, steps };
}

export type KitRun = { sessions: KitSession[]; charges: { t: number; usd: number }[]; recorded: string; capUsd: number | null; limitAt: number | null };

// wall2: nine agents at once on three machines, no cap.
// pair1: Claude Code and Codex on the same bug, a machine each. wall5: run 1's task and mix, a machine each, $5 key never reached.
const RUNS = { wall2, wall5, pair1 } as unknown as Record<string, Wall>;

// The ledger bills by machine, so an agent's own cost is known only when no other agent shared its machine.
function ownCost(wall: Wall, p: Wall['panes'][number]) {
  if (wall.panes.filter((q) => q.sandboxId === p.sandboxId).length > 1) return undefined;
  return wall.charges.filter((c) => c.sandboxId === p.sandboxId).reduce((sum, c) => sum + c.usd, 0);
}

export type RunName = 'wall2' | 'wall5' | 'pair1';

export function kitRun(name: RunName): KitRun {
  const wall = RUNS[name];
  const at = new Date(wall.recordedAt);
  return {
    sessions: wall.panes.map((p) => project(p, ownCost(wall, p))),
    // The ledger's own rows (model calls and machine seconds), by second from the moment the task went out.
    charges: wall.charges.map((c) => ({ t: c.t, usd: c.usd })),
    recorded: `${at.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}, ${at.toISOString().slice(11, 16)} UTC`,
    capUsd: wall.capUsd ?? null,
    limitAt: wall.limitAt ?? null,
  };
}
