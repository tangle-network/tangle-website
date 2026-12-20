import { useEffect, useState } from 'react';
import { Button } from '@tangle-network/ui/primitives';
import { TerminalStage, useRunClock, Wire } from '@tangle-network/ui/story';
import { story, STORY_ORDER } from '../../data/agent-story';
import type { Harness } from '../../data/harnesses';
import Trace from './Trace';
import Program from './Program';

const titles: Record<string, string> = {
  'claude-code': 'Build a company',
  codex: 'Ship time travel',
  prime: 'Fix a microwave',
  opencode: 'Perfect the toast',
  pi: 'Center a div',
  hermes: 'Find the end of π',
};

function Terminal({ agent }: { agent: Harness }) {
  const clip = story[agent.id];
  const { ref, clockMs } = useRunClock({ endMs: clip.durationMs, holdMs: 2600 });
  return <div ref={ref} className="bp-instrument bp-screen">
    <TerminalStage clock={false} clockMs={clockMs} sandbox="tangle"
      runs={[{ id: agent.id, agent: { ...agent, model: { name: clip.model } }, startMs: 0,
        sandboxId: clip.sandboxId, terminal: { kind: 'cast', src: clip.cast } }]} />
  </div>;
}

// The keys sit on the same sockets at both widths. On phones the second bank
// plugs in below the first, with three pairs of contacts instead of six.
function Cables({ active, agents, outlet = false }: { active: string; agents: Harness[]; outlet?: boolean }) {
  return <div className={`bp-loom${outlet ? ' outlet' : ''}`} aria-hidden="true">
    {[agents.length, 3].map(cols => <svg key={cols} data-circuit viewBox="0 0 1200 104" preserveAspectRatio="none">
      {agents.slice(0, cols).map((agent, i) => {
        const pin = (i + .5) * 1200 / cols;
        const bus = cols === 3 ? 600 : outlet ? 350 : 888;
        const sign = Math.sign(pin - bus);
        const tail = bus + (i - (cols-1)/2)*10;
        const mid = 34 + (i+1) * 7;
        const hot = agents.some((item, n) => item.id === active && n % cols === i);
        const d = sign ? `M${tail} 0V${mid-12}q0 12 ${12*sign} 12H${pin-12*sign}q${12*sign} 0 ${12*sign} 12V104` : `M${pin} 0V104`;
        return <Wire key={agent.id} className={hot ? 'hot' : undefined} d={d} flow={outlet ? 'reverse' : 'forward'} />;
      })}
    </svg>)}
  </div>;
}

export default function AgentCircuit({ harnesses }: { harnesses: Harness[] }) {
  const agents = STORY_ORDER.map(id => harnesses.find(h => h.id === id)).filter((h): h is Harness => !!h && !!story[h.id]);
  const more = harnesses.filter(h => !story[h.id]);
  const [id, choose] = useState(agents[0]?.id);
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const requested = new URL(location.href).searchParams.get('agent');
    if (requested && STORY_ORDER.includes(requested)) choose(requested);
    setMounted(true);
  }, []);
  const agent = agents.find(h => h.id === id) ?? agents[0];
  if (!agent) return null;
  const clip = story[agent.id];
  return <>
    <section className="wrap bp-agents" id="agents" aria-labelledby="agents-title" data-cta-placement="agents">
      <div className="bp-dispatch">
        <div>
          <h2 id="agents-title" className="display">Bring the agent you already use.</h2>
          <p className="lead">Pick an agent to follow its task into a Tangle sandbox.</p>
        </div>
        <div className="bp-ticket" aria-live="polite" aria-atomic="true">
          <strong><img src={agent.logo} width="22" height="22" alt="" />Task for {agent.name}</strong>
          <p key={agent.id}>{clip.prompt}</p>
        </div>
      </div>
      <Cables agents={agents} active={agent.id} />
      <div className="bp-switches" role="group" aria-label="Agent and task">
        {agents.map(h => <Button key={h.id} variant="bare" type="button" className="bp-key" aria-pressed={agent.id === h.id}
          aria-controls="use-cases program" data-track={`agent:${h.id}`} onClick={() => choose(h.id)}>
          <img src={h.logo} alt="" width="34" height="34"/>
          <strong>{h.name}</strong><span>{titles[h.id]}</span><i aria-hidden="true"/>
        </Button>)}
      </div>
      <Cables agents={agents} active={agent.id} outlet />
      <div id="use-cases" className="bp-split bp-first">
        <Terminal agent={agent} key={agent.id} />
        <div className="bp-caption">
          <h3>Build from a prompt.</h3>
          <p>Run several ideas at once. Each agent gets a separate computer, so they can edit the same files without overwriting each other’s work.</p>
          <p>Attach your terminal to follow {agent.name} and type the next instruction.</p>
          <a href={agent.launchHref ?? '/agent/'} data-track="agent-setup" data-cta="agent-setup" className="jump">Set up {agent.name} <span aria-hidden="true">→</span></a>
        </div>
      </div>
      <div className="bp-others">
        <span>Also on Tangle</span>
        {more.map(h => <a key={h.id} href={h.launchHref ?? '/agent/'} data-track={`agent-other:${h.id}`}>
          <img src={h.logo} alt="" width="24" height="24" loading="lazy" />{h.name}</a>)}
      </div>
      <Trace start={.28} end={.7} label="Workspace" />
      <div className="bp-split bp-second">
        <div className="bp-caption">
          <h3>Open it in Sandbox.</h3>
          <p>Pick up the same project in your browser. Ask for a change, open the files and run a command alongside the chat.</p>
          <a className="jump" href="https://sandbox.tangle.tools/dashboard" data-cta="workspace" data-track="workspace">Open Sandbox <span aria-hidden="true">↗</span></a>
        </div>
        <a className="bp-instrument bp-workspace" href="https://sandbox.tangle.tools/dashboard" aria-label="Open the Sandbox workspace">
          <picture>
            <source media="(max-width: 599px)" srcSet="/images/blueprint/workspace-phone.png" />
            <img src="/images/blueprint/workspace.png" loading="lazy" alt="The Sandbox workspace with the project files, terminal and chat open." />
          </picture>
        </a>
      </div>
    </section>
    <Program agent={agent} mounted={mounted} />
  </>;
}
