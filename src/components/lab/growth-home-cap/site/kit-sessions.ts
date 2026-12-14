// Projects the site's recorded agent sessions (src/data/runs/sandboxes) into AgentTimeline items from
// @tangle-network/ui/chat, each stamped with the second it appeared in the recording. The kit renders
// them; nothing here draws a terminal. Every command, path, sentence and status is the record's.
import fixATest from '../../../../data/runs/sandboxes/fix-a-test.json';
import watchAnAgent from '../../../../data/runs/sandboxes/watch-an-agent.json';
import askForAnApp from '../../../../data/runs/sandboxes/ask-for-an-app.json';
import worker from '../../../../data/runs/sandboxes/worker.json';
import fixAndCommit from '../../../../data/runs/sandboxes/fix-and-commit.json';

export type Step = { t: number; item: any };
export type KitSession = { key: string; agent: string; logo: string; machine: string; prompt: string; recordedAt: string; end: number; costUsd: number | null; steps: Step[] };

const SOURCES = [
  { key: 'fix-a-test', run: fixATest, agent: 'Claude Code', logo: '/images/harness/claude-code.svg', prompt: '`npm test` fails. Find the cause and fix it.' },
  { key: 'fix-and-commit', run: fixAndCommit, agent: 'Codex', logo: '/images/harness/codex.png', prompt: 'The test tagged null-guard fails. Fix the cause.' },
  { key: 'watch-an-agent', run: watchAnAgent, agent: 'Claude Code', logo: '/images/harness/claude-code.svg', prompt: 'The test tagged timezone fails. Fix the cause.' },
  { key: 'worker', run: worker, agent: 'Codex', logo: '/images/harness/codex.png', prompt: 'Upgrade each dependency one at a time. Run the tests after each upgrade and revert any that breaks them.' },
  { key: 'ask-for-an-app', run: askForAnApp, agent: 'Claude Code', logo: '/images/harness/claude-code.svg', prompt: 'Build a small to-do list web app in plain Node, no dependencies. Start it on port 3000 in the background.' },
];

const TYPES = new Set(['bash', 'read', 'write', 'edit', 'glob', 'grep', 'list']);
const unwrap = (cmd: string) => (cmd.match(/^\/bin\/(?:ba)?sh -lc (['"])([\s\S]*)\1$/)?.[2] ?? cmd).replace(/^cd \S+ && /, '');
const short = (p: string) => p.replace(/^\/home\/agent\/(sandbox-demo\/)?/, '');
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

function project(src: (typeof SOURCES)[number]): KitSession {
  const events = (src.run as any).events as any[];
  const create = events.find((e) => e.kind === 'call' && e.name === 'create');
  const t0 = create ? create.atMs + create.durationMs : 0;
  const steps: Step[] = [{ t: 0, item: { id: 'prompt', kind: 'message', role: 'user', content: src.prompt } }];
  let last = 0;
  for (const e of events) {
    const part = e.kind === 'stream' ? e.data?.part : null;
    if (!part) continue;
    const t = Math.max(0, (e.atMs - t0) / 1000);
    if (part.type === 'text' && part.text?.trim()) {
      steps.push({ t, item: { id: part.id, kind: 'message', role: 'assistant', content: clip(part.text.trim(), 600) } });
      last = t;
    } else if (part.type === 'tool') {
      const tool = String(part.tool).toLowerCase();
      const input = part.state?.input ?? {};
      const label = tool === 'bash' ? clip(unwrap(String(input.command ?? '')).split('\n')[0], 120) : short(String(input.file_path ?? input.path ?? input.pattern ?? tool));
      const status = part.state?.status === 'completed' ? 'success' : part.state?.status === 'failed' ? 'error' : 'running';
      const output = typeof part.state?.output === 'string' ? clip(part.state.output, 400) : undefined;
      steps.push({ t, item: { id: part.id, kind: 'tool', call: { id: part.id, type: TYPES.has(tool) ? tool : 'unknown', label, status, output } } });
      last = t;
    }
  }
  return { key: src.key, agent: src.agent, logo: src.logo, machine: (create?.result?.id ?? '').replace(/^sandbox-/, ''), prompt: src.prompt, recordedAt: (src.run as any).run.recordedAt, end: last, costUsd: (src.run as any).run.costUsd ?? null, steps };
}

export const kitSessions: KitSession[] = SOURCES.map(project);
