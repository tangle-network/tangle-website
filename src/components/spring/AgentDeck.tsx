import { memo, useCallback, useEffect, useRef, useState, useMemo, type CSSProperties } from 'react';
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

function PatchCables({ active, agents, select }: { active: string; agents: Harness[]; select: (id: string) => void }) {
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
        const lane = Math.floor(i / cols);
        const inset = lane === 1 ? 11 : 1;
        const rail = side < 0 ? inset : row.offsetWidth - inset;
        const contact = cx + side * card.offsetWidth / 2;
        const entry = cy + card.offsetHeight / 2;
        // Take the outer wires sideways first. Bending all six down together
        // on a narrow panel puts their click targets on top of one another.
        const elbow = x + side * grid.width * (lane === 1 ? .20 : .31);
        return `M${x} ${y} C${elbow} ${y + (lane === 1 ? 16 : 4)} ${rail} ${y + (lane === 1 ? 12 : 2)} ${rail} ${y + 44} V${entry - 16} Q${rail} ${entry} ${contact} ${entry}`;
      });
      setLayout({ viewBox: `0 0 ${board.width} ${board.height}`, paths });
    }
    const observer = new ResizeObserver(route);
    [panel, row, ticket, ...row.children].forEach(el => observer.observe(el));
    return () => observer.disconnect();
  }, []);
  return <svg className="patch-cables" ref={ref} viewBox={layout?.viewBox} preserveAspectRatio="none" aria-hidden="true" data-circuit="">
    {layout?.paths.map((d, i) => <Wire key={agents[i].id} d={d} pathLength={100}
      onClick={() => select(agents[i].id)} data-connected={active === agents[i].id || undefined} />)}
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

// Mount every recording once at a fixed width. Only
// the selected recording advances. An inactive terminal never paints over the live one.
const Frame = memo(function Frame({ agent, time, done }: { agent: Harness; time: number; done: boolean }) {
  const clip = story[agent.id];
  return <Replay clockMs={time} run={{
    id: agent.id, agent: { ...agent, model: { name: clip.model } }, sandboxId: clip.sandboxId,
    startMs: 0, status: done ? 'passed' : 'working', result: done ? tasks[agent.id].result : undefined,
    terminal: { kind: 'cast', src: clip.cast },
  }} />;
});

const Recording = memo(function Recording({ agent, active, onResult }: {
  agent: Harness; active: boolean; onResult: (done: boolean) => void;
}) {
  const clip = story[agent.id];
  const task = tasks[agent.id];
  const first = agent.id === 'codex' ? 3_000 : 250;
  const { ref, clockMs: elapsed, still } = useRunClock({ endMs: clip.durationMs - first, holdMs: 3000, atMs: active ? undefined : 0 });
  // The cast timestamps are in milliseconds. Batch writes into tenths of a
  // second to avoid updating the entire terminal on every display frame.
  const clockMs = still ? clip.durationMs : first + Math.floor(elapsed / 100) * 100;
  const done = !!task.finish && clockMs >= task.finish;
  const [celebrated, setCelebrated] = useState(false);
  useEffect(() => { if (active) onResult(done); }, [active, done, onResult]);
  useEffect(() => {
    if (!done || celebrated) return;
    const timer = window.setTimeout(() => setCelebrated(true), 1300);
    return () => window.clearTimeout(timer);
  }, [done, celebrated]);
  return <div className="recording-screen" ref={ref} aria-hidden={!active}>
    <Frame agent={agent} time={clockMs} done={done} />
    {active && done && !still && !celebrated && <Confetti />}
  </div>;
});

export default function AgentDeck({ harnesses, revision }: { harnesses: Harness[]; revision: string }) {
  const featured = useMemo(() => STORY_ORDER.map(id => harnesses.find(h => h.id === id)).filter((h): h is Harness => !!h && !!story[h.id]), [harnesses]);
  const others = useMemo(() => harnesses.filter(h => !story[h.id]), [harnesses]);
  const [choice, setChoice] = useState('codex');
  const [finished, setFinished] = useState(false);
  const select = useCallback((id: string) => {
    if (id === choice) return;
    setFinished(false);
    setChoice(id);
  }, [choice]);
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
  }, [choice, finished, featured]);
  const active = featured.find(h => h.id === choice) ?? featured[0];
  if (!active) return null;
  return <>
    <div className="agent-console">
    <div className="patch-panel">
      <PatchCables active={active.id} agents={featured} select={select} />
      <div className="task-stack" aria-live="polite">
        {featured.map(h => <div key={h.id} className="ticket" aria-hidden={h.id !== active.id}>
          <span className="task-stamp" data-agent={h.id} aria-hidden="true" />
          <span className="sp-agent"><img src={h.logo} alt="" />Task for {h.name}</span>
          <p>{story[h.id].prompt}</p>
        </div>)}
      </div>
      <div className="sockets" ref={sockets} role="group" aria-label="Choose a task">
        {featured.map((h, i) => {
          const selected = h.id === active.id;
          return <div className="socket" key={h.id} data-lit={selected || undefined} style={{ animationDelay: -i * .3 + 's' }}>
            <span className="task-stamp" data-agent={h.id} aria-hidden="true" />
            <AgentRunCard agent={h} sandboxId={story[h.id].sandboxId} clock={false} elapsedMs={0}
              selected={selected} pinned={selected} lastLine={tasks[h.id].name}
              status={selected && finished ? 'passed' : 'working'}
              onSelect={() => select(h.id)} />
          </div>;
        })}
      </div>
    </div>
    <div id="terminal" className="sp-monitor">
      {featured.map(h => <Recording key={h.id} agent={h} active={active.id === h.id} onResult={setFinished} />)}
    </div>
    <div className="sp-more">
      <a className="mk-btn mk-ghost" href={active.launchHref ?? '/agent/'} data-track="agent-setup" data-cta="agent-setup">
        <img src={active.logo} alt="" />Set up {active.name}
      </a>
      <ul className="hs-others" aria-label="More coding agents">
        {others.map(h => <li key={h.id}><a href={h.launchHref ?? '/agent/'} data-track={`agent-other:${h.id}`} aria-label={`Set up ${h.name}`}>
          <img src={h.logo} alt="" loading="lazy" />{h.name}</a></li>)}
      </ul>
    </div>
    </div>
    <Editors agent={active} agents={featured} revision={revision} />
  </>;
}
