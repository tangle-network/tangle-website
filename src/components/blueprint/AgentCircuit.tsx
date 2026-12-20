import { useEffect, useState, type ReactNode } from 'react';
import { TerminalReplay } from '@tangle-network/ui/marketing';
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
  // Replay into a wrapping terminal on narrow screens. Preserve the original
  // 120-column cursor moves in the hidden terminal managed by TerminalReplay.
  const [narrow, shrink] = useState(false);
  useEffect(() => {
    const resize = new ResizeObserver(([entry]) => shrink(entry.contentRect.width < 720));
    resize.observe(ref.current!);
    return () => resize.disconnect();
  }, [ref]);
  const replay = <TerminalReplay src={clip.cast} title={`${agent.name} in ${clip.sandboxId}`}
    fontSize={narrow ? 12 : 13} positionMs={clockMs} readable={narrow}
    revealText={narrow && clockMs < 7000 ? clip.prompt.slice(0, 14) : undefined} />;
  return <div ref={ref}>
    <TerminalStage clock={false} clockMs={clockMs} sandbox="tangle"
      runs={[{ id: agent.id, agent: { ...agent, model: { name: clip.model } }, startMs: 0,
        sandboxId: clip.sandboxId, terminal: { kind: 'live', node: replay } }]} />
  </div>;
}

// The keys sit on the same sockets at both widths. On phones the second bank
// plugs in below the first, with three pairs of contacts instead of six.
function Cables({ active, agents, outlet = false }: { active: string; agents: Harness[]; outlet?: boolean }) {
  return <div className={`bp-loom${outlet ? ' outlet' : ''}`} aria-hidden="true">
    {[agents.length, 3].map(cols => <svg key={cols} data-circuit viewBox="0 0 1200 104" preserveAspectRatio="none">
      {agents.slice(0, cols).map((agent, i) => {
        const pin = (i + .5) * 1200 / cols;
        const bus = cols === 3 ? 600 : outlet ? 384 : 826;
        const sign = Math.sign(pin - bus);
        const tail = bus + (i - (cols-1)/2)*10;
        const mid = 34 + (i+1) * 7;
        const hot = agents.some((item, n) => item.id === active && n % cols === i);
        const d = sign ? `M${tail} 0V${mid-12}q0 12 ${12*sign} 12H${pin-12*sign}q${12*sign} 0 ${12*sign} 12V104` : `M${pin} 0V104`;
        return <Wire variant="bundle" key={agent.id} className={hot ? 'hot' : undefined} d={d} flow={outlet ? 'reverse' : 'forward'} />;
      })}
    </svg>)}
  </div>;
}

export default function AgentCircuit({ harnesses, children }: { harnesses: Harness[]; children: ReactNode }) {
  const agents = STORY_ORDER.map(id => harnesses.find(h => h.id === id)).filter((h): h is Harness => !!h && !!story[h.id]);
  const more = harnesses.filter(h => !story[h.id]);
  const [id, setAgent] = useState('codex');
  const [mounted, setMounted] = useState(false);
  function choose(id: string) {
    setAgent(id);
    const url = new URL(location.href);
    // Keep a shared example in sync if the visitor tries another agent.
    if (url.searchParams.has('agent')) {
      url.searchParams.set('agent', id);
      history.replaceState(history.state, '', url);
    }
  }
  useEffect(() => {
    const requested = new URL(location.href).searchParams.get('agent');
    if (requested && STORY_ORDER.includes(requested)) setAgent(requested);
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
          <p className="lead">Pick a task to follow it into a Tangle sandbox.</p>
        </div>
        <div className="bp-ticket" aria-live="polite" aria-atomic="true">
          <strong><img src={agent.logo} width="22" height="22" alt="" />Task for {agent.name}</strong>
          <p key={agent.id}>{clip.prompt}</p>
        </div>
      </div>
      <Cables agents={agents} active={agent.id} />
      <div className="bp-switches" role="group" aria-label="Agent and task">
        {agents.map((h, i) => <Button key={h.id} variant="bare" type="button" className="bp-key" aria-pressed={agent.id === h.id}
          aria-controls="use-cases program" data-track={`agent:${h.id}`} onClick={() => choose(h.id)}>
          {i >= 3 && <svg className="bp-hop" viewBox="0 0 6 20" preserveAspectRatio="none" data-circuit aria-hidden="true">
            <Wire variant="bundle" d="M3 0V20" pathLength={290} flow={agents.indexOf(agent) % 3 === i % 3 ? 'forward' : 'off'} />
          </svg>}
          <img src={h.logo} alt="" width="34" height="34"/>
          <strong>{h.name}</strong><span>{titles[h.id]}</span><i aria-hidden="true"/>
        </Button>)}
      </div>
      <Cables agents={agents} active={agent.id} outlet />
      <div id="use-cases" className="bp-split bp-first">
        <div className="bp-instrument bp-screen">
          <Terminal agent={agent} key={agent.id} />
        </div>
        <div className="bp-caption">
          <h3>Build from a prompt.</h3>
          <p>Give each agent a copy of your project. They can work on the same files at once without overwriting each other’s changes.</p>
          <p>Attach your terminal to watch {agent.name} work and type the next instruction.</p>
          <a href={agent.launchHref ?? '/agent/'} data-track="agent-setup" data-cta="agent-setup" className="jump">
            Set up {agent.name} <span aria-hidden="true">→</span>
          </a>
        </div>
      </div>
      <div className="bp-others">
        <span>Also on Tangle</span>
        {more.map(h => <a key={h.id} href={h.launchHref ?? '/agent/'} aria-label={`Set up ${h.name}`} data-track={`agent-other:${h.id}`}>
          <img src={h.logo} alt="" width="24" height="24" loading="lazy" />{h.name}</a>)}
      </div>
      <Trace start={.28} end={.7} label="Workspace" narrow={{start: .28, end: .975}} />
      {children}
    </section>
    <Program agent={agent} mounted={mounted} agents={agents} choose={choose} />
  </>;
}
