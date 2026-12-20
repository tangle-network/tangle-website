import { useMemo, useState, type CSSProperties } from 'react';
import { RunFanout, TerminalStage, useRunClock, type AgentRun } from '@tangle-network/ui/story';
import type { Harness } from '../../data/harnesses';
import catalog from '../../data/recordings/control-room.json';

// The same command in every recording at https://sandbox.tangle.tools/harnesses.json.
// The cuts end on the agent's reply, before the CLI detaches. Play the last part of
// each in parallel. The green segments are playback positions, never test scores.
const order = ['claude-code', 'codex', 'opencode', 'kimi-code', 'pi', 'prime', 'hermes', 'openclaw', 'factory-droids', 'exo', 'nanocode', 'acp'];
const start: Record<string, number> = {
  'claude-code': 91300, codex: 4110, opencode: 13400, 'kimi-code': 4200, pi: 4210, prime: 1050,
  hermes: 7400, openclaw: 25000, acp: 10200,
};
const task = { text: catalog.task, repo: { url: 'https://github.com/tangle-network/sandbox-demo' } };
const recordings: Record<string, { sandboxId: string; posterMs: number }> = catalog.captures;

function recordingsFor(harnesses: Harness[]): AgentRun[] {
  return order.flatMap((id) => {
    const agent = harnesses.find((item) => item.id === id);
    if (!agent || !recordings[id]) return [];
    const { sandboxId, posterMs } = recordings[id];
    const fromMs = start[id] ?? 500;
    return [{
      id, agent, sandboxId, startMs: 0, endMs: posterMs - fromMs, result: 'Done',
      terminal: { kind: 'cast' as const, src: '/recordings/control-room/' + id + '.cast', fromMs },
    }];
  });
}

export default function Wall({ harnesses }: { harnesses: Harness[] }) {
  const runs = useMemo(() => recordingsFor(harnesses), [harnesses]);
  const [selected, setSelected] = useState('codex');
  const agent = harnesses.find((item) => item.id === selected)!;
  const second = runs.findIndex((r) => r.id === selected) >= 6;
  const visible = useMemo(() => second ? runs.slice(6) : runs.slice(0, 6), [runs, second]);
  const rest = second ? runs.slice(0, 6) : runs.slice(6);
  const end = Math.max(...visible.map((r) => r.endMs!));
  const { ref, clockMs, still, playing } = useRunClock({ endMs: end * 2, holdMs: 2500 });
  const at = still ? end : Math.floor(clockMs / 100) * 50;
  const fill = Object.fromEntries(visible.map((r, i) => {
    const offset = r.terminal?.kind === 'cast' ? r.terminal.fromMs! : 0;
    return ['--clip' + i, Math.min(1, (offset + at) / (offset + r.endMs!))];
  }));
  return <div className="cr-wall" ref={ref} data-playing={playing || undefined}>
    <h2 className="display" id="agents-title">Bring the agent you already use.</h2>
    <div className="cr-rack" style={fill as CSSProperties}>
      <RunFanout task={task} runs={visible} activeId={selected} pinnedId={selected}
        clockMs={at} clock={false} still={still} onSelect={setSelected} />
    </div>
    <div className="cr-screen">
      <TerminalStage runs={visible} activeId={selected} clockMs={at} clock={false} sandbox="tangle" />
    </div>
    <div className="cr-bank">
      <a className="mk-btn mk-ghost" href={agent.launchHref ?? '/agent/'} data-cta="agent-setup" data-track="agent-setup">
        Set up {agent.name}
      </a>
      <div className="cr-more" role="group" aria-label="Other agents on the same task">
        {rest.map((r) => <button type="button" key={r.id} onClick={() => setSelected(r.id)}
          aria-label={'Watch ' + r.agent.name}>
          <img src={r.agent.logo} alt="" width="24" height="24" />{r.agent.name}
        </button>)}
      </div>
    </div>
  </div>;
}
