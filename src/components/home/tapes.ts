// Turns the production runs the site already records (src/data/runs, written by
// scripts/record-examples.mts) into short tapes a page can replay at real speed.
// Every line, time, machine id and cost comes from the recording; nothing is made up.
import fixATest from '../../data/runs/sandboxes/fix-a-test.json';
import watchAnAgent from '../../data/runs/sandboxes/watch-an-agent.json';
import askForAnApp from '../../data/runs/sandboxes/ask-for-an-app.json';
import worker from '../../data/runs/sandboxes/worker.json';
import fixAndCommit from '../../data/runs/sandboxes/fix-and-commit.json';

export type TapeLine = { t: number; k: 'prompt' | 'cmd' | 'edit' | 'write' | 'read' | 'say' | 'ok'; s: string; done?: number; fail?: boolean };
export type Tape = {
  key: string;
  machine: string;
  agent: string;
  logo: string;
  recordedAt: string;
  durationMs: number;
  costUsd: number | null;
  lines: TapeLine[];
};

type Run = { run: { id?: string; recordedAt: string; costUsd?: number | null }; events: any[] };

// The prompt each example sends, verbatim from src/examples/sandboxes/*.mts.
const SOURCES: { key: string; run: Run; agent: string; logo: string; prompt: string }[] = [
  { key: 'fix-a-test', run: fixATest as Run, agent: 'Claude Code', logo: '/images/harness/claude-code.svg', prompt: '`npm test` fails. Find the cause and fix it.' },
  { key: 'worker', run: worker as Run, agent: 'Codex', logo: '/images/harness/codex.png', prompt: 'Upgrade each dependency one at a time. Run the tests after each upgrade and revert any that breaks them.' },
  { key: 'ask-for-an-app', run: askForAnApp as Run, agent: 'Claude Code', logo: '/images/harness/claude-code.svg', prompt: 'Build a small to-do list web app in plain Node, no dependencies. Start it on port 3000 in the background.' },
  { key: 'fix-and-commit', run: fixAndCommit as Run, agent: 'Codex', logo: '/images/harness/codex.png', prompt: 'The test tagged null-guard fails. Fix the cause.' },
  { key: 'watch-an-agent', run: watchAnAgent as Run, agent: 'Claude Code', logo: '/images/harness/claude-code.svg', prompt: 'The test tagged timezone fails. Fix the cause.' },
];

const short = (path: string) => path.replace(/^\/home\/agent\/(sandbox-demo\/)?/, '');
// A long line is cut at a word or token boundary, never inside one.
const firstLine = (s: string, max = 96) => {
  const line = s.split('\n').map((l) => l.trim()).find(Boolean) ?? '';
  if (line.length <= max) return line;
  const cut = line.slice(0, max - 1);
  const at = cut.lastIndexOf(' ');
  // A dangling shell operator reads as broken; end on the last whole command part.
  return `${(at > max / 2 ? cut.slice(0, at) : cut).replace(/\s*(?:&&|\|\||;|\|)\s*$/, '')} …`;
};
// The agent's words: its first sentence, whole. Every first sentence in these runs is 103 characters or fewer.
const firstSentence = (s: string) => {
  const line = firstLine(s, 400);
  return firstLine(line.match(/^.+?[.!?:](?=\s|$)/)?.[0] ?? line, 140);
};
const plain = (s: string) => s.replace(/\*\*|`/g, '');
// Codex wraps each command as /bin/bash -lc "cd <repo> && <command>"; show the command.
const unwrap = (cmd: string) => {
  const m = cmd.match(/^\/bin\/(?:ba)?sh -lc (['"])([\s\S]*)\1$/);
  const inner = m ? m[2] : cmd;
  return inner.replace(/^cd \S+ && /, '');
};

function toTape(src: (typeof SOURCES)[number]): Tape {
  const { run, events } = src.run;
  const create = events.find((e) => e.kind === 'call' && e.name === 'create');
  const machine = create?.result?.id ?? run.id ?? '';
  // The clock starts when the machine is running and the agent gets its prompt.
  const t0 = create ? create.atMs + create.durationMs : events[0]?.atMs ?? 0;
  const lines: TapeLine[] = [{ t: 0, k: 'prompt', s: src.prompt }];
  const byPart = new Map<string, TapeLine>();
  let lastAgentAt = 0;
  for (const e of events) {
    const at = Math.max(0, e.atMs - t0);
    if (e.kind !== 'stream') continue;
    const part = e.data?.part;
    if (!part) continue;
    if (part.type === 'text' && part.text) {
      const existing = byPart.get(part.id);
      const s = firstSentence(plain(part.text));
      if (existing) existing.s = s;
      else { const l: TapeLine = { t: at, k: 'say', s }; byPart.set(part.id, l); lines.push(l); }
      lastAgentAt = at;
      continue;
    }
    if (part.type !== 'tool') continue;
    const tool = String(part.tool).toLowerCase();
    const input = part.state?.input ?? {};
    const status = part.state?.status;
    let line = byPart.get(part.id);
    if (!line) {
      const k: TapeLine['k'] = tool === 'bash' ? 'cmd' : tool === 'edit' ? 'edit' : tool === 'write' ? 'write' : 'read';
      const s = tool === 'bash' ? firstLine(unwrap(String(input.command ?? ''))) : short(String(input.file_path ?? input.path ?? ''));
      if (!s) continue;
      line = { t: at, k, s };
      byPart.set(part.id, line);
      lines.push(line);
    }
    if (status === 'completed' || status === 'failed') {
      line.done = at;
      if (status === 'failed') line.fail = true;
    }
    lastAgentAt = at;
  }
  // The run ends at the agent's last event; the tape closes on the recorded result.
  const durationMs = Math.round(lastAgentAt);
  lines.push({ t: durationMs, k: 'ok', s: 'done' });
  lines.sort((a, b) => a.t - b.t);
  return {
    key: src.key,
    machine,
    agent: src.agent,
    logo: src.logo,
    recordedAt: run.recordedAt,
    durationMs,
    costUsd: typeof run.costUsd === 'number' ? run.costUsd : null,
    lines,
  };
}

export const tapes: Tape[] = SOURCES.map(toTape);

const day = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const dates = tapes.map((t) => t.recordedAt).sort();
const [from, to] = [day(dates[0]), day(dates.at(-1)!)];
// One day when every tape was recorded on it: the served caption read "recorded Dec 14 to Dec 14".
export const recordedSpan = from === to ? from : `${from} to ${to}`;
