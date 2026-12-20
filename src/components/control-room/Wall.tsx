import { memo, useCallback, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Button } from '@tangle-network/ui/primitives';
import { RunFanout, TerminalStage, Wire, useRunClock, type AgentRun } from '@tangle-network/ui/story';
import type { Harness } from '../../data/harnesses';
import catalog from '../../data/recordings/control-room.json';

// https://sandbox.tangle.tools/harnesses.json records this task in each sandbox.
// Skip installation and CLI splash screens, and cut before the terminal detaches.
const order = ['claude-code', 'codex', 'opencode', 'kimi-code', 'pi', 'prime', 'hermes', 'openclaw', 'factory-droids', 'exo', 'nanocode', 'acp'];
const start: Record<string, number> = {
  'claude-code': 91300, codex: 5910, opencode: 13400, 'kimi-code': 4400, pi: 4210, prime: 1050,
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

type Bank = { runs: AgentRun[]; selected: string; choose: (id: string) => void };

// The green segments are positions in the recording. Wires move independently
// in CSS, so only ask the terminals to redraw on a new frame.
const Rack = memo(function Rack({ runs, selected, choose, at, still }: Bank & { at: number; still: boolean }) {
  const fill = Object.fromEntries(runs.map((r, i) => {
    const offset = r.terminal?.kind === 'cast' ? r.terminal.fromMs! : 0;
    return ['--clip' + i, Math.min(1, (offset + at) / (offset + r.endMs!))];
  }));
  return <>
    <div className="cr-rack" style={fill as CSSProperties}>
      <RunFanout task={task} runs={runs} activeId={selected} pinnedId={selected}
        clockMs={at} clock={false} still={still} onSelect={choose} />
    </div>
    <svg className="cr-jack" viewBox="0 0 1200 62" preserveAspectRatio="none" aria-hidden="true">
      {runs.map((run, i) => {
        const x = 1200 * (i + .5) / runs.length;
        const socket = 600 + (i - (runs.length - 1) / 2) * 10;
        return <Wire key={run.id} d={'M' + x + ' 0 C' + x + ' 36 ' + socket + ' 26 ' + socket + ' 62'}
          still={still} flow={run.id === selected ? 'forward' : 'off'} />;
      })}
    </svg>
    <div className="cr-screen">
      <TerminalStage runs={runs} activeId={selected} clockMs={at} clock={false} sandbox="tangle" />
    </div>
  </>;
});

function Recordings(props: Bank) {
  const end = Math.max(...props.runs.map((r) => r.endMs!));
  const { ref, clockMs, still, playing } = useRunClock({ endMs: end * 2, holdMs: 2000 });
  return <div ref={ref} data-playing={playing || undefined}>
    <Rack {...props} at={still ? end : Math.floor(clockMs / 100) * 50} still={still} />
  </div>;
}

export default function Wall({ harnesses }: { harnesses: Harness[] }) {
  const [first, other] = useMemo(() => {
    const all = recordingsFor(harnesses);
    return [all.slice(0, 6), all.slice(6)];
  }, [harnesses]);
  const [selected, setSelected] = useState('codex');
  const wall = useRef<HTMLDivElement>(null);
  const choose = useCallback((id: string) => {
    setSelected(id);
    const stage = wall.current?.querySelector('.cr-screen');
    if (!stage) return;
    const top = stage.getBoundingClientRect().top;
    if (top > innerHeight * .72 || top < 0) {
      stage.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    }
  }, []);
  const second = other.some(run => run.id === selected);
  const agent = harnesses.find(item => item.id === selected) ?? harnesses.find(item => item.id === first[0].id)!;
  return <div className="cr-wall" ref={wall}>
    <h2 className="display" id="agents-title">Bring the agent you already use.</h2>
    <Recordings key={Number(second)} runs={second ? other : first} selected={agent.id} choose={choose} />
    <div className="cr-bank">
      <a className="mk-btn mk-ghost" href={agent.launchHref ?? '/agent/'}
        data-cta="agent-setup" data-track="agent-setup">
        {agent.launchHref ? 'Set up ' + agent.name : 'Get a setup prompt'}
      </a>
      <div className="cr-more" role="group" aria-label="Other agents on the same task">
        {(second ? first : other).map((r) => <Button variant="ghost" key={r.id} onClick={() => choose(r.id)}
          aria-label={'Watch ' + r.agent.name}>
          <img src={r.agent.logo} alt="" width="24" height="24" />{r.agent.name}
        </Button>)}
      </div>
    </div>
  </div>;
}
