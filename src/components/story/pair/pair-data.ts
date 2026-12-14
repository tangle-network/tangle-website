// Run pair1: Claude Code and Codex given one bug at once, each on its own machine. Every figure a reader sees
// comes from the record: the test counts and when they flipped, the end second, the diff stat, each machine's
// billed rows, and the commands each agent ran.
import pair1 from '../../home/runs/pair1.json';

const LOGO: Record<string, string> = { 'claude-code': '/images/harness/claude-code.svg', codex: '/images/harness/codex.png' };
const COLOR: Record<string, string> = { 'claude-code': 'var(--claude-code)', codex: 'var(--codex)' };

function clean(cmd: string) {
  let c = cmd.replace(/^\/bin\/bash -lc ["']/, '').replace(/["']$/, '');
  c = c.replace(/^cd \/home\/agent\/sandbox-demo && /, '');
  c = c.replace(/ <<'(EOF|PATCH)'$/, '');
  return c;
}

export const pair = pair1.panes.map((p) => {
  const usd = pair1.charges.filter((c) => c.sandboxId === p.sandboxId).reduce((s, c) => s + c.usd, 0);
  const last = p.tests[p.tests.length - 1];
  const m = /\+(\d+) −(\d+) in (\d+) files/.exec(p.result.diffStat)!;
  const seen = new Set<string>();
  const lines: { t: number; kind: 'cmd' | 'say'; text: string }[] = [];
  for (const e of p.events) {
    const part = e.part as any;
    if (part.type === 'tool' && part.state.status === 'running' && !seen.has(part.id)) {
      seen.add(part.id);
      const input = part.state.input;
      const text = input.command ? clean(input.command) : `${part.tool} ${String(input.file_path).replace('/home/agent/sandbox-demo/', '')}`;
      lines.push({ t: e.atMs / 1000, kind: 'cmd', text });
    }
  }
  // Each message once, at its final text, first line only.
  const said = new Map<string, { t: number; text: string }>();
  for (const e of p.events) {
    const part = e.part as any;
    if (part.type === 'text' && part.text.trim()) said.set(part.id, { t: e.atMs / 1000, text: part.text.trim().split('\n')[0] });
  }
  for (const s of said.values()) lines.push({ t: s.t, kind: 'say', text: s.text });
  lines.sort((a, b) => a.t - b.t);
  return {
    agent: p.agent,
    harness: p.harness,
    logo: LOGO[p.harness],
    color: COLOR[p.harness],
    end: p.end.t,
    seconds: Math.round(p.end.t),
    usd,
    cost: `$${usd.toFixed(4)}`,
    add: Number(m[1]),
    del: Number(m[2]),
    files: Number(m[3]),
    diff: p.result.diffStat,
    before: p.result.testsBefore.pass,
    total: last.total,
    after: last.pass,
    flips: p.tests,
    passAt: last.t,
    lines,
  };
});
