import { useEffect, useState, type ReactNode } from 'react';
import { Button } from '@tangle-network/ui/primitives';
import { TerminalStage, useRunClock, type AgentRun } from '@tangle-network/ui/story';
import { story, STORY_ORDER } from '../../data/agent-story';
import type { Harness } from '../../data/harnesses';
import Connections from './Connections';
import ProgramFlow from './ProgramFlow';

const assignments: Record<string, string> = {
  'claude-code': 'Build me a company',
  codex: 'Ship time travel behind a flag',
  prime: 'Fix the halting problem in my microwave',
  opencode: 'Make the perfect toast',
  pi: 'Center a div to the pixel',
  hermes: 'Find the last digit of pi',
};

function Replay({ harness }: { harness: Harness }) {
  const { id, name, logo } = harness;
  const clip = story[id];
  const { ref, clockMs } = useRunClock({ endMs: clip.durationMs });
  const run: AgentRun = {
    id, agent: { id, name, logo, model: { name: clip.model } },
    startMs: 0, sandboxId: clip.sandboxId, terminal: { kind: 'cast', src: clip.cast },
  };
  return <div ref={ref} className="run-screen" id="terminal" data-socket="screen" data-agent={id}>
    <TerminalStage runs={[run]} clockMs={clockMs} clock={false} sandbox="tangle" prompt={clip.prompt} />
  </div>;
}

export default function AgentLab({ harnesses, children, login }: { harnesses: Harness[]; children?: ReactNode; login?: ReactNode }) {
  const agents = STORY_ORDER.map(id => harnesses.find(h => h.id === id)).filter((h): h is Harness => !!h && !!story[h.id]);
  const more = harnesses.filter(h => !story[h.id]);
  const [selected, setSelected] = useState('opencode');
  useEffect(() => {
    const requested = new URLSearchParams(location.search).get('agent');
    if (requested && STORY_ORDER.includes(requested)) setSelected(requested);
  }, []);
  const active = agents.find(h => h.id === selected) ?? agents[0];
  if (!active) return null;
  const pick = (id: string) => {
    setSelected(id);
    const url = new URL(location.href);
    url.searchParams.set('agent', id);
    history.replaceState(history.state, '', url);
  };
  return <>
    <section className="wrap lab" id="agents" aria-labelledby="agents-title" data-cta-placement="agents">
      <div className="lab-copy">
        <h2 className="display" id="agents-title">Bring the agent you already use.</h2>
        <p className="lead">Start a project with a prompt. Switch between your agents’ terminals as they work or open their changes in Sandbox.</p>
      </div>
      <div className="terminal-rack">
        <Connections rack active={active.id} onPick={pick} />
        <div className="agent-ports" role="group" aria-label="Choose a terminal">
          {agents.map(h => <Button key={h.id} variant="bare" type="button" className="agent-port"
            data-socket={h.id} aria-pressed={active === h} onClick={() => pick(h.id)}>
            <img src={h.logo} width={38} height={38} alt="" loading="lazy" />
            <span><strong>{h.name}</strong><span>{assignments[h.id]}</span></span>
          </Button>)}
        </div>
        <Replay key={active.id} harness={active} />
      </div>
      <div className="start-agent">
        <a className="mk-btn mk-primary" href={active.launchHref ?? '/agent/'} data-track="agent-setup" data-cta="agent-setup">
          Set up {active.name} <span aria-hidden="true">→</span>
        </a>
        <a className="mk-btn mk-ghost" href="#program">See the code</a>
        <ul aria-label="More agents on Tangle">{more.map(h => (
          <li key={h.id}><a aria-label={'Set up ' + h.name} href={h.launchHref ?? '/agent/'} data-track={'agent-other:' + h.id}>
            <img src={h.logo} width={24} height={24} loading="lazy" alt="" />{h.name}
          </a></li>
        ))}</ul>
      </div>
    </section>
    {children}
    <ProgramFlow agent={active} loginCommand={login} />
  </>;
}
