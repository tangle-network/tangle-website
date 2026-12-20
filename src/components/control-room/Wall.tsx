import { memo, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { Check, Copy } from 'lucide-react';
import { Button } from '@tangle-network/ui/primitives';
import { writeClipboard } from '@tangle-network/ui/code-presentation';
import { AgentRunCard, TerminalStage, Wire, useRunClock } from '@tangle-network/ui/story';
import { story, STORY_ORDER } from '../../data/agent-story';
import type { Harness } from '../../data/harnesses';
import { useProfile, taskNames } from './useProfile';

type Bank = { agents: Harness[]; active: Harness; choose: (id: string) => void };

// Reserve the longest cast's ticket height, including while the short Pi
// prompt is selected. The clicked sockets stay under the pointer.
const reserve = STORY_ORDER.map(id => story[id].prompt).sort((a, b) => b.length - a.length)[0];

function Ticket({ agent }: { agent: Harness }) {
  const [copied, setCopied] = useState('');
  const { prompt } = story[agent.id];
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(''), 2000);
    return () => clearTimeout(timer);
  }, [copied]);
  async function copy() {
    try {
      await writeClipboard(prompt);
      setCopied('Copied');
    } catch {
      const range = document.createRange();
      range.selectNodeContents(document.getElementById('wall-prompt')!);
      window.getSelection()?.removeAllRanges();
      window.getSelection()?.addRange(range);
      setCopied('Copy manually');
    }
  }
  return <div className="sr-ticket" data-theme="website" data-agent={agent.id}>
    <div className="sr-ticket-h">
      <span className="cr-agent"><img src={agent.logo} alt="" width="24" height="24" />Task for {agent.name}</span>
      <Button variant="ghost" size="sm" onClick={copy} aria-label="Copy prompt">
        {copied === 'Copied' ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
        <span aria-live="polite">{copied || 'Copy'}</span>
      </Button>
    </div>
    <div className="cr-assignment">
      <div className="sr-ticket-p">
        <p id="wall-prompt" aria-live="polite">{prompt}</p>
        <span aria-hidden="true" data-reserve={reserve} />
      </div>
      <span className="cr-stamp" aria-hidden="true" />
    </div>
  </div>;
}

// Route to the measured sockets. Narrow screens use a central bundle between
// two columns so the six tasks and the start of the terminal fit together.
function useSockets() {
  const ref = useRef<HTMLDivElement>(null);
  const [routes, setRoutes] = useState<string[]>([]);
  useEffect(() => {
    const rack = ref.current!;
    const slots = [...rack.querySelectorAll<HTMLElement>('.sr-fan-slot')];
    const row = rack.querySelector<HTMLElement>('.sr-fan-row')!;
    const draw = () => {
      const { left, top, width } = rack.getBoundingClientRect();
      const ticket = rack.querySelector('.sr-ticket')!.getBoundingClientRect();
      const centre = ticket.left - left + ticket.width / 2;
      const y0 = ticket.bottom - top - 4;
      const folded = slots.some(slot => slot.offsetTop !== slots[0].offsetTop);
      setRoutes(slots.map((slot, i) => {
        const box = slot.getBoundingClientRect();
        const y = box.top - top;
        if (folded) {
          const sign = i % 2 ? 1 : -1;
          const x = width / 2 + sign * (14 - Math.floor(i / 2) * 5);
          const end = (sign > 0 ? box.left : box.right) - left;
          const mid = y + box.height / 2;
          return 'M' + x + ' ' + y0 + ' V' + (mid - 9) + ' q0 9 ' + sign * 9 + ' 9 H' + (end + sign * 2);
        }
        const x = centre + (i - (slots.length - 1) / 2) * 11;
        const end = box.left - left + box.width / 2;
        const sign = Math.sign(end - x);
        const turn = Math.min(17, Math.abs(end - x) / 2) * sign;
        const lane = y0 + 26 + 11 * (sign < 0 ? i : slots.length - 1 - i);
        return 'M' + x + ' ' + y0 + ' V' + (lane - 17) + ' Q' + x + ' ' + lane + ' ' + (x + turn) +
          ' ' + lane + ' H' + (end - turn) + ' Q' + end + ' ' + lane + ' ' + end + ' ' + (lane + 17) + ' V' + (y + 3);
      }));
    };
    const observer = new ResizeObserver(draw);
    [rack, row, ...slots].forEach(el => observer.observe(el));
    return () => observer.disconnect();
  }, []);
  return { ref, routes };
}

// The green track follows the position in each real cast. A clip ending is
// not a verdict on its task. No check count or estimated completion is used.
const Rack = memo(function Rack({ agents, active, choose, clock, still }: Bank & { clock: number; still: boolean }) {
  const { ref, routes } = useSockets();
  // The shared card hides the visible clock with clock=false but its title
  // and aria-label keep ticking. Use the actual task and location as its name.
  useLayoutEffect(() => {
    ref.current?.querySelectorAll('.sr-card[title]').forEach(el => {
      el.removeAttribute('title');
      el.removeAttribute('aria-label');
    });
  }, [ref, clock, still]);
  const position = (id: string) => {
    const { durationMs } = story[id];
    const offset = id === 'codex' ? 4200 : 0;
    return still ? durationMs : Math.min(durationMs, offset + clock % (durationMs - offset + 2500));
  };
  const clip = story[active.id];
  return <>
    <div className="sr-fan" ref={ref}>
      <div className="sr-fan-head">
        <h2 className="display" id="agents-title">Bring the agent you already use.</h2>
        <Ticket key={active.id} agent={active} />
      </div>
      <svg className="sr-wires" width="100%" height="100%" aria-hidden="true">
        {routes.map((d, i) => <Wire key={agents[i].id} d={d} still={still}
          data-on={agents[i] === active || undefined} onClick={() => choose(agents[i].id)} />)}
      </svg>
      <div className="sr-fan-row" role="group" aria-label="Watch an agent">
        {agents.map(agent => {
          const { sandboxId, durationMs } = story[agent.id];
          const at = position(agent.id);
          return <div key={agent.id} className="sr-fan-slot" style={{ '--position': at / durationMs } as CSSProperties}>
            <AgentRunCard agent={agent} sandboxId={sandboxId} lastLine={taskNames[agent.id]}
              status={at >= durationMs ? 'stopped' : 'working'} elapsedMs={at} clock={false} still={still}
              selected={agent === active} pinned={agent === active} onSelect={() => choose(agent.id)} />
          </div>;
        })}
      </div>
    </div>
    <svg className="cr-jack" viewBox="0 0 1200 64" preserveAspectRatio="none" aria-hidden="true">
      {agents.map((agent, i) => {
        const x = 1200 * (i + .5) / agents.length;
        const socket = 600 + (i - (agents.length - 1) / 2) * 10;
        return <Wire key={agent.id} d={'M' + x + ' 0 C' + x + ' 36 ' + socket + ' 28 ' + socket + ' 64'}
          still={still} data-on={agent === active || undefined} flow={agent === active ? 'forward' : 'off'} />;
      })}
    </svg>
    <div className="cr-screen" id="agent-screen">
      <TerminalStage activeId={active.id} clockMs={position(active.id)} clock={false} sandbox="tangle"
        runs={[{ id: active.id, agent: { ...active, model: { name: clip.model } }, sandboxId: clip.sandboxId,
          startMs: 0, status: position(active.id) >= clip.durationMs ? 'stopped' : 'working', terminal: { kind: 'cast', src: clip.cast } }]} />
    </div>
  </>;
});

function Recordings(props: Bank) {
  const { ref, clockMs, still, playing } = useRunClock({ endMs: 3_600_000, holdMs: 0 });
  return <div ref={ref} data-playing={playing || undefined}>
    <Rack {...props} clock={Math.floor(clockMs / 100) * 100} still={still} />
  </div>;
}

export default function Wall({ harnesses }: { harnesses: Harness[] }) {
  const { agents, active, choose } = useProfile(harnesses);
  return <div className="cr-wall">
    <Recordings agents={agents} active={active} choose={choose} />
    <div className="cr-bank">
      <a className="mk-btn mk-ghost" href="#use-cases" data-cta="agent-code">See the code ↓</a>
      <div className="cr-more" role="group" aria-label="Set up another coding agent">
        {harnesses.filter(h => !STORY_ORDER.includes(h.id)).map(agent =>
          <a key={agent.id} href={agent.launchHref ?? '/agent/'} data-cta="agent-setup" data-track={'agent-setup:' + agent.id}
            aria-label={'Set up ' + agent.name}><img src={agent.logo} alt="" width="24" height="24" />{agent.name}</a>)}
      </div>
    </div>
  </div>;
}
