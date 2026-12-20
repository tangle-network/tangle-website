import { useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AgentRunCard, Wire } from '@tangle-network/ui/story';
import { story, STORY_ORDER } from '../../data/agent-story';
import type { Harness } from '../../data/harnesses';
import Programs from './Programs';
import PaintedLead from './PaintedLead';
import Terminal from './Terminal';

const subjects: Record<string, string> = {
  'claude-code': 'Build a company', codex: 'Ship time travel', prime: 'Fix the microwave',
  opencode: 'Perfect the toast', pi: 'Center a div', hermes: 'Find π’s last digit',
};
const starts: Record<string, number> = { codex: 4900, prime: 7550 };

type Props = {
  harnesses: Harness[];
  revision: string;
  children: ReactNode;
};

// Both ends are measured in the same coordinate system. Below the tablet
// breakpoint the cable bundle travels down the gap between the two columns.
function usePatchPanel() {
  const board = useRef<HTMLDivElement>(null);
  const [routes, setRoutes] = useState<{ input: string; output: string }[]>([]);
  useEffect(() => {
    const root = board.current!;
    const ticket = root.querySelector<HTMLElement>('.assignment')!;
    const cards = [...root.querySelectorAll<HTMLElement>('.sr-card')];
    const terminal = root.parentElement!.querySelector<HTMLElement>('.job-wall .sr-stage')!;
    const resize = new ResizeObserver(() => {
      const { width, left, top } = root.getBoundingClientRect();
      const height = terminal.getBoundingClientRect().top - top + 1;
      const compact = cards[2].getBoundingClientRect().top !== cards[0].getBoundingClientRect().top;
      const start = ticket.getBoundingClientRect().bottom - top - 5;
      setRoutes(cards.map((el, i) => {
        const bounds = el.getBoundingClientRect();
        const x = bounds.left - left + bounds.width / 2;
        const y = bounds.top - top;
        const side = i % 2 === 0 ? -1 : 1;
        const port = width / 2 + (i - (cards.length - 1) / 2) * 14;
        if (compact) {
          const stem = width / 2 + side * (13 - Math.floor(i / 2) * 4);
          const mid = y + el.offsetHeight / 2;
          const jack = x - side * (el.offsetWidth / 2 - 1);
          return {
            input: 'M' + stem + ' ' + start + ' V' + (mid - 12) + ' q0 9 ' + side * 9 + ' 9 H' + jack,
            output: 'M' + jack + ' ' + (mid + 3) + ' H' + (stem + side * 9) + ' q' + -side * 9 + ' 0 ' + -side * 9 + ' 9 V' + height,
          };
        }
        const lane = start + 17 + Math.min(i, cards.length - i - 1) * 10;
        const turn = Math.sign(x - port) * 12;
        const bottom = y + el.offsetHeight;
        return {
          input: 'M' + port + ' ' + start + ' V' + (lane - 12) + ' Q' + port + ' ' + lane + ' ' + (port + turn) + ' ' + lane +
            ' H' + (x - turn) + ' Q' + x + ' ' + lane + ' ' + x + ' ' + (lane + 12) + ' V' + (y + 2),
          output: 'M' + x + ' ' + (bottom - 2) + ' C' + x + ' ' + (bottom + 30) + ' ' + port + ' ' + (height - 30) + ' ' + port + ' ' + height,
        };
      }));
    });
    for (const el of [root, ticket, terminal, ...cards]) resize.observe(el);
    for (const [i, card] of cards.entries()) {
      card.removeAttribute('title');
      const id = STORY_ORDER[i];
      card.setAttribute('aria-label', [card.querySelector('strong')?.textContent, subjects[id], story[id].sandboxId].join(', '));
    }
    return () => resize.disconnect();
  }, []);
  return { board, routes };
}

export default function RunBook({ harnesses, children, revision }: Props) {
  const agents = useMemo(() => STORY_ORDER.map(id => harnesses.find(h => h.id === id))
    .filter((h): h is Harness => !!h && !!story[h.id]), [harnesses]);
  const [id, choose] = useState('codex');
  const selected = agents.find(h => h.id === id) ?? agents[0];
  // Prioritise the visible switch over tokenising the code further down.
  const example = useDeferredValue(selected);
  const { board, routes } = usePatchPanel();
  useEffect(() => {
    const linked = new URL(location.href).searchParams.get('agent');
    if (linked && agents.some(agent => agent.id === linked)) choose(linked);
  }, [agents]);

  return <>
    <section id="agents" className="control" aria-labelledby="agents-title" data-cta-placement="agents">
      <PaintedLead />

      <div className="wrap">
        <h2 className="display" id="agents-title">Bring the agent you already use.</h2>
        <div className="patch" ref={board} data-circuit="">
          <div className="assignment" aria-live="polite" aria-atomic="true">
            {agents.map(h => <div key={h.id} className="order-slip" aria-hidden={h.id !== selected.id}>
              <strong><img width="23" height="23" src={h.logo} alt="" /> Task for {h.name}</strong>
              <p>{story[h.id].prompt}</p>
            </div>)}
          </div>
          <svg className="patch-leads" aria-hidden="true">
            {routes.map(({ input, output }, i) => {
              const agent = agents[i];
              const hot = agent === selected;
              return <Wire key={agent.id} d={hot ? input + ' ' + output : input} data-hot={hot || undefined}
                flow={hot ? 'forward' : 'off'} onClick={() => choose(agent.id)} />;
            })}
          </svg>
          <div className="job-bank" role="group" aria-label="Choose a task">
            {agents.map(h => (
              <div className="run-socket" key={h.id}><span className="stamp" data-agent={h.id} aria-hidden="true" />
              <AgentRunCard agent={h} sandboxId={story[h.id].sandboxId} status="working" clock={false}
                elapsedMs={0} selected={h === selected} pinned={h === selected} lastLine={subjects[h.id]}
                onSelect={() => choose(h.id)} sandbox={false} /></div>
            ))}
          </div>
        </div>
        <div className="job-wall" id="terminal">
          {agents.map(h => <Terminal key={h.id} agent={h} clip={story[h.id]} active={h === selected} start={starts[h.id]} />)}
        </div>
        <div className="control-links">
          <a className="mk-btn mk-ghost" href="#program">Run {selected.name} from code <span aria-hidden="true">↓</span></a>
          <div className="job-others" aria-label="Set up another agent">
            {harnesses.filter(h => !story[h.id]).map(h =>
              <a href={h.launchHref ?? '/agent/'} key={h.id} data-track={'agent-other:' + h.id}>
                <img width="23" height="23" src={h.logo} alt="" loading="lazy" />{h.name}
              </a>)}
          </div>
        </div>
      </div>
    </section>
    <div className="daylight" data-theme="website">
      {children}
      <Programs agents={agents} agent={example} revision={revision} />
    </div>
  </>;
}
