import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AgentRunCard, TerminalStage, Wire, useRunClock } from '@tangle-network/ui/story';
import { story, STORY_ORDER } from '../../data/agent-story';
import type { Harness } from '../../data/harnesses';
import Programs from './Programs';

const subjects: Record<string, string> = {
  'claude-code': 'Build a company', codex: 'Ship time travel', prime: 'Fix the microwave',
  opencode: 'Perfect the toast', pi: 'Center a div', hermes: 'Find π’s last digit',
};

type Props = {
  harnesses: Harness[];
  children: ReactNode;
  forward: ReactNode;
  reverse: ReactNode;
};

// Take the path to the actual button, including when the cards fold into two columns.
// On the phone the middle channel carries the wires between the rows.
function Switchboard({ agents, selected, choose }: {
  agents: Harness[]; selected: Harness; choose: (id: string) => void;
}) {
  const board = useRef<HTMLDivElement>(null);
  const [paths, setPaths] = useState<string[]>([]);
  useEffect(() => {
    const root = board.current!;
    const ticket = root.querySelector<HTMLElement>('.job-ticket')!;
    const cards = [...root.querySelectorAll<HTMLElement>('.sr-card')];
    const resize = new ResizeObserver(() => {
      const { width, top, left } = root.getBoundingClientRect();
      const start = ticket.getBoundingClientRect().bottom - top - 5;
      const compact = cards.length > 2 && cards[2].offsetTop !== cards[0].offsetTop;
      setPaths(cards.map((el, index) => {
        const box = el.getBoundingClientRect();
        const x = box.left - left + box.width / 2;
        const y = box.top - top;
        const delta = index - (cards.length - 1) / 2;
        if (compact) {
          const column = index % 2 === 0 ? -1 : 1;
          const stem = width / 2 + (13 - Math.floor(index / 2) * 5) * column;
          const mid = y + box.height / 2;
          return 'M ' + stem + ' ' + start + ' V ' + (mid - 10) + ' q 0 10 ' + (column * 10) + ' 10 H ' + x;
        }
        const plug = width / 2 + delta * 22;
        const bend = start + (y - start) * (.75 - Math.abs(delta) * .14);
        const turn = Math.sign(delta) * 20;
        return 'M ' + plug + ' ' + start + ' V ' + (bend - 20) + ' q 0 20 ' + turn + ' 20 H ' +
          (x - turn) + ' q ' + turn + ' 0 ' + turn + ' 20 V ' + (y + 8);
      }));
    });
    for (const el of [root, ticket, ...cards]) resize.observe(el);
    // The kit's clock option hides the time in the card. Name its action and
    // the job instead of reporting a zero time in the tooltip as well.
    cards.forEach((el, i) => {
      const { name, id } = agents[i];
      el.removeAttribute('title');
      el.setAttribute('aria-label', 'Watch ' + name + ' in ' + story[id].sandboxId + '. ' + subjects[id]);
    });
    return () => resize.disconnect();
  }, [agents]);

  return (
    <div className="job-board" ref={board}>
      <svg className="job-fan" aria-hidden="true">
        {paths.map((d, i) => <Wire key={agents[i].id} d={d} data-hot={agents[i].id === selected.id || undefined}
          flow={agents[i].id === selected.id ? 'both' : 'forward'} onClick={() => choose(agents[i].id)} />)}
      </svg>
      <div className="job-ticket" aria-live="polite">
        <div><img width="23" height="23" src={selected.logo} alt="" />Task for {selected.name}</div>
        <p>{story[selected.id].prompt}</p>
      </div>
      <div className="job-bank" role="group" aria-label="Choose an agent to see its task and terminal">
        {agents.map(h => (
          <AgentRunCard key={h.id} agent={h} sandboxId={story[h.id].sandboxId} status="working" clock={false}
            elapsedMs={0} selected={h.id === selected.id} pinned={h.id === selected.id} lastLine={subjects[h.id]}
            onSelect={() => choose(h.id)} />
        ))}
      </div>
    </div>
  );
}

function Terminal({ agent }: { agent: Harness }) {
  const s = story[agent.id];
  const { ref, clockMs } = useRunClock({ endMs: s.durationMs, holdMs: 2400 });
  return (
    <div className="job-terminal" ref={ref}>
      <TerminalStage clockMs={clockMs} clock={false} runs={[{
        id: agent.id, agent, startMs: 0, status: 'working', sandboxId: s.sandboxId,
        terminal: { kind: 'cast', src: s.cast },
      }]} />
    </div>
  );
}

export default function RunBook({ harnesses, children, forward, reverse }: Props) {
  const agents = useMemo(() => STORY_ORDER.map(id => harnesses.find(h => h.id === id))
    .filter((h): h is Harness => !!h && !!story[h.id]), [harnesses]);
  const [id, choose] = useState('codex');
  const selected = agents.find(h => h.id === id) ?? agents[0];
  useEffect(() => {
    const linked = new URL(location.href).searchParams.get('agent');
    if (linked && agents.some(agent => agent.id === linked)) choose(linked);
  }, [agents]);

  return (
    <>
      <section className="wrap job-runs" id="agents" aria-labelledby="agents-title" data-cta-placement="agents">
        <h2 className="display" id="agents-title">Bring the agent you already use.</h2>
        <Switchboard agents={agents} selected={selected} choose={choose} />
        <div className="job-others">
          {harnesses.filter(h => !story[h.id]).map(h =>
            <a href={h.launchHref ?? '/agent/'} key={h.id} data-track={'agent-other:' + h.id}>
              <img width="23" height="23" src={h.logo} alt="" loading="lazy" />{h.name}
            </a>)}
        </div>
      </section>
      <div className="wrap job-bridge">{forward}</div>
      <div className="daylight" data-theme="website">
        <section className="wrap job-scene" id="terminal" aria-labelledby="terminal-title">
          <div className="job-copy">
            <h2 className="display" id="terminal-title">Watch from your terminal.</h2>
            <p className="lead">Send a prompt to {selected.name} on Tangle. Close your laptop and come back to the same files, shell and running processes.</p>
            <a className="jump" href="#program">See the code <span aria-hidden="true">↓</span></a>
          </div>
          <Terminal key={selected.id} agent={selected} />
        </section>
        {children}
        <Programs agent={selected} forward={forward} reverse={reverse} />
      </div>
    </>
  );
}
