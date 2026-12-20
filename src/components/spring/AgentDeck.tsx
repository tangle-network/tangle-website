import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { AgentRunCard, useRunClock, Wire } from '@tangle-network/ui/story';
import { story, STORY_ORDER } from '../../data/agent-story';
import type { Harness } from '../../data/harnesses';
import Replay from './Replay';
import Editors from './Editors';

// Point to outcomes in the actual screen recordings. A clip that ends mid-task has no finish event.
const tasks: Record<string, { name: string; finish?: number; result?: string }> = {
  codex: { name: 'Ship time travel', finish: 13_200, result: 'Paradox blocked' },
  'claude-code': { name: 'Build a company' },
  prime: { name: 'Fix my microwave', finish: 26_600, result: 'Stopped at zero' },
  opencode: { name: 'Perfect my toast', finish: 8_000, result: 'Perfect toast' },
  pi: { name: 'Center a div' },
  hermes: { name: 'Find the last digit of π' },
};

function PatchCables({ active, agents }: { active: string; agents: Harness[] }) {
  const ref = useRef<SVGSVGElement>(null);
  const [layout, setLayout] = useState<{ viewBox: string; paths: string[] }>();
  useEffect(() => {
    const panel = ref.current!.parentElement!;
    const ticket = panel.querySelector<HTMLElement>('.task-stack')!;
    const row = panel.querySelector<HTMLElement>('.sockets')!;
    function route() {
      const board = panel.getBoundingClientRect();
      if (!board.width || !board.height) return;
      const start = ticket.getBoundingClientRect();
      const grid = row.getBoundingClientRect();
      const x = start.left - board.left + start.width / 2;
      const y = start.bottom - board.top;
      // Card offsets stay still while the spring moves. The row is their offset parent.
      const cols = getComputedStyle(row).gridTemplateColumns.split(' ').length;
      const paths = Array.from(row.children, (node, i) => {
        const card = node as HTMLElement;
        const cx = grid.left - board.left + card.offsetLeft + card.offsetWidth / 2;
        const cy = grid.top - board.top + card.offsetTop;
        const side = i % cols < cols / 2 ? -1 : 1;
        if (i < cols) {
          const bend = (cy - y) * .58;
          return `M${x} ${y} C${x} ${y + bend} ${cx} ${cy - bend} ${cx} ${cy}`;
        }
        const rail = side < 0 ? 5 : row.offsetWidth - 5;
        const contact = cx + side * card.offsetWidth / 2;
        const entry = cy + card.offsetHeight / 2;
        return `M${x} ${y} C${x} ${y + 38} ${rail} ${y + 12} ${rail} ${y + 68} V${entry - 16} Q${rail} ${entry} ${contact} ${entry}`;
      });
      setLayout({ viewBox: `0 0 ${board.width} ${board.height}`, paths });
    }
    const observer = new ResizeObserver(route);
    [panel, row, ticket, ...row.children].forEach(el => observer.observe(el));
    return () => observer.disconnect();
  }, []);
  return <svg className="patch-cables" ref={ref} viewBox={layout?.viewBox} preserveAspectRatio="none" aria-hidden="true" data-circuit="">
    {layout?.paths.map((d, i) => ({ d, i, selected: active === agents[i].id }))
      .sort((a, b) => Number(a.selected) - Number(b.selected))
      .map(({ d, i, selected }) => <Wire key={agents[i].id} d={d} pathLength={100}
        style={{ animationDelay: -i * .3 + 's' }} data-connected={selected || undefined} />)}
  </svg>;
}

function Confetti() {
  return <div className="sprinkles" aria-hidden="true">{Array.from({ length: 30 }, (_, i) => {
    const angle = (i * 2.4) % Math.PI;
    const distance = 70 + (i * 31) % 120;
    return <i key={i} style={{
      '--x': Math.cos(angle) * distance + 'px', '--y': -Math.sin(angle) * distance + 'px',
      '--twist': (i % 2 ? -1 : 1) * (270 + i * 20) + 'deg', animationDelay: (i % 6) * 18 + 'ms',
    } as CSSProperties} />;
  })}</div>;
}

function Recording({ agent, onResult }: { agent: Harness; onResult: (done: boolean) => void }) {
  const clip = story[agent.id];
  const task = tasks[agent.id];
  const first = agent.id === 'codex' ? 3_000 : 250;
  const { ref, clockMs: elapsed, still } = useRunClock({ endMs: clip.durationMs - first, holdMs: 3000 });
  const clockMs = first + elapsed;
  const done = !!task.finish && clockMs >= task.finish;
  const [celebrated, setCelebrated] = useState(false);
  useEffect(() => { onResult(done); }, [done, onResult]);
  useEffect(() => {
    if (!done || celebrated) return;
    const timer = window.setTimeout(() => setCelebrated(true), 1300);
    return () => window.clearTimeout(timer);
  }, [done, celebrated]);
  return <div className="sp-monitor" id="terminal" ref={ref}>
    <Replay clockMs={clockMs} run={{
      id: agent.id, agent: { ...agent, model: { name: clip.model } }, sandboxId: clip.sandboxId,
      startMs: 0, status: done ? 'passed' : 'working', result: done ? task.result : undefined,
      terminal: { kind: 'cast', src: clip.cast },
    }} />
    {done && !still && !celebrated && <Confetti />}
  </div>;
}

export default function AgentDeck({ harnesses }: { harnesses: Harness[] }) {
  const featured = STORY_ORDER.map(id => harnesses.find(h => h.id === id)).filter((h): h is Harness => !!h && !!story[h.id]);
  const others = harnesses.filter(h => !story[h.id]);
  const [choice, setChoice] = useState('codex');
  const [finished, setFinished] = useState(false);
  const sockets = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const id = new URLSearchParams(location.search).get('run');
    if (id && STORY_ORDER.includes(id)) setChoice(id);
  }, []);
  useEffect(() => {
    // The shared card hides its clock visually but still includes it in the tooltip and name.
    sockets.current?.querySelectorAll('.sr-card').forEach((button, i) => {
      const { name, id } = featured[i];
      button.setAttribute('aria-label', [name, tasks[id].name, story[id].sandboxId, button.getAttribute('data-status')].join(', '));
      button.removeAttribute('title');
    });
  }, [choice, finished, harnesses]);
  const active = featured.find(h => h.id === choice) ?? featured[0];
  if (!active) return null;
  return <>
    <div className="patch-panel">
      <PatchCables active={active.id} agents={featured} />
      <div className="task-stack" aria-live="polite">
        {featured.map(h => <div key={h.id} className="ticket" aria-hidden={h.id !== active.id}>
          <span className="task-stamp" data-agent={h.id} aria-hidden="true" />
          <span className="sp-agent"><img src={h.logo} alt="" />{h.name}</span>
          <p>{story[h.id].prompt}</p>
        </div>)}
      </div>
      <div className="sockets" ref={sockets} role="group" aria-label="Choose a task">
        {featured.map((h, i) => {
          const selected = h.id === active.id;
          return <div className="socket" key={h.id} data-lit={selected || undefined} style={{ animationDelay: -i * .3 + 's' }}>
            <AgentRunCard agent={h} sandboxId={story[h.id].sandboxId} clock={false} elapsedMs={0}
              selected={selected} pinned={selected} lastLine={tasks[h.id].name}
              status={selected && finished ? 'passed' : 'working'}
              onSelect={() => { if (!selected) { setFinished(false); setChoice(h.id); } }} />
          </div>;
        })}
      </div>
    </div>
    <Recording agent={active} key={active.id} onResult={setFinished} />
    <div className="sp-more">
      <a className="mk-btn mk-ghost" href={active.launchHref ?? '/agent/'} data-track="agent-setup" data-cta="agent-setup">
        <img src={active.logo} alt="" />Set up {active.name}
      </a>
      <ul className="hs-others" aria-label="More coding agents">
        {others.map(h => <li key={h.id}><a href={h.launchHref ?? '/agent/'} data-track={`agent-other:${h.id}`} aria-label={`Set up ${h.name}`}>
          <img src={h.logo} alt="" loading="lazy" />{h.name}</a></li>)}
      </ul>
    </div>
    <Editors agent={active} />
  </>;
}
