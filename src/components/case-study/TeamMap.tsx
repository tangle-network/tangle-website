// Who worked with whom. The lead is in the middle, whoever ran the team stands above, every line is messages that arrived,
// thicker for more of them, and a broken line is one that was turned away. With `live` the same drawing shows one moment: who has
// started, who is working, and the messages on their way. Violet is only ever a message.
import { memo, useMemo, useRef, type CSSProperties, type KeyboardEvent } from 'react';
import { ASKER, along, bend, places, type Link, type Spot, type TeamAgent } from './team';
import type { AgentState, Flight } from './record-data';
import './team-map.css';

interface Props {
  agents: TeamAgent[]; links: Link[]; refused?: [string, string][]; label: string;
  selected?: string | null; onSelect?: (id: string) => void;
  /** Each agent's state at the moment shown. */
  live?: ReadonlyMap<string, AgentState>;
  /** What each agent at work is doing at the moment shown. */
  tasks?: ReadonlyMap<string, string>;
  /** Everyone sending or receiving a message at the moment shown. */
  lit?: string;
}
const INSET = .27, SAYS: Record<AgentState, string> = { working: 'at work', waiting: 'waiting', finished: 'finished', absent: 'not started yet' };

export default memo(function TeamMap({ agents, links, refused = [], label, selected = null, onSelect, live, tasks, lit = '' }: Props) {
  const box = useRef<HTMLDivElement>(null), w = 940, h = 600;
  const spots = useMemo(() => places(agents, INSET), [agents]), most = Math.max(...links.map((l) => l[2]), 1), all = useMemo(() => [agents[0], { id: ASKER, name: 'Tangle', role: ASKER }, ...agents.slice(1)], [agents]);
  const near = useMemo(() => new Set(links.flatMap(([a, b]) => (a === selected ? [b] : b === selected ? [a] : []))), [links, selected]), speaking = new Set(lit.split(' '));
  // Nobody's first word is a report: an agent the lead started has a thin line even when nothing came back.
  const started = useMemo(() => { const has = new Set(links.flatMap(([a, b]) => [a, b])); return agents.slice(1).filter((a) => !has.has(a.id)).map((a): [string, string] => [agents[0].id, a.id]); }, [agents, links]);
  const turn = (e: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!step) return;
    e.preventDefault(); const nodes = [...box.current!.querySelectorAll<HTMLButtonElement>('button')], i = nodes.indexOf(document.activeElement as HTMLButtonElement), next = nodes[(i + step + nodes.length) % nodes.length];
    next.focus(); if (!live) onSelect?.(next.dataset.id!);
  };
  const line = (a: string, b: string) => bend(spots.get(a)!, spots.get(b)!, w, h), touches = (a: string, b: string) => selected !== null && (a === selected || b === selected), here = (id: string) => !live || id === ASKER || live.get(id) !== 'absent';
  return (
    <div className="cs-map" ref={box} data-live={live ? '' : undefined} data-picked={selected ?? undefined} role="group" aria-label={label} onKeyDown={onSelect && turn}>
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
        <path d={line(ASKER, agents[0].id)} data-on={touches(ASKER, agents[0].id) || undefined} />
        {started.map(([a, b]) => here(b) && <path key={b} d={line(a, b)} data-on={touches(a, b) || undefined} />)}
        {links.map(([a, b, n]) => here(a) && here(b) && <path key={a + b} d={line(a, b)} data-on={touches(a, b) || undefined} style={{ '--w': live ? 1 : 1 + 4 * Math.sqrt(n / most) } as CSSProperties} />)}
        {!live && refused.map(([a, b]) => <path key={`x${a}${b}`} className="cs-map-refused" d={line(a, b)} data-on={touches(a, b) || undefined} />)}
      </svg>
      {all.map((agent) => {
        const at = spots.get(agent.id)!, on = agent.id === selected, state = agent.id === ASKER ? undefined : live?.get(agent.id);
        const props = { 'data-side': at.side, 'data-state': state, 'data-near': near.has(agent.id) || undefined, 'data-lit': speaking.has(agent.id) || undefined, style: { '--x': at.x, top: `${(at.y * 100).toFixed(2)}%` } as CSSProperties };
        const task = state === 'working' ? tasks?.get(agent.id) : undefined, inside = <><i /><span>{agent.name}{task && <small>{task}</small>}</span></>;
        return onSelect && !(live && agent.id === ASKER)
          ? <button key={agent.id} type="button" data-id={agent.id} aria-pressed={on} aria-label={state && `${agent.name}, ${task ?? SAYS[state]}`} tabIndex={on || (selected === null && agent === agents[0]) ? 0 : -1} onClick={() => onSelect(agent.id)} {...props}>{inside}</button>
          : <span key={agent.id} {...props}>{inside}</span>;
      })}
    </div>
  );
});

/** The messages on their way, drawn over a map of the same team. */
export function Messages({ agents, flights }: { agents: TeamAgent[]; flights: readonly Flight[] }) {
  const spots = useMemo(() => places(agents, INSET), [agents]), w = 940, h = 600;
  const at = (a: Spot, b: Spot, k: number): CSSProperties => { const [x, y] = along(a, b, k); return { '--x': x, top: `${y * 100}%` } as CSSProperties; };
  return (
    <div className="cs-map-air" aria-hidden="true">
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
        {flights.map((m) => { const a = spots.get(m.from), b = spots.get(m.to); return a && b && <path key={`${m.at}${m.from}${m.to}`} d={bend(a, b, w, h)} opacity={m.glow} data-refused={m.refused} />; })}
      </svg>
      {flights.map((m) => { const a = spots.get(m.from), b = spots.get(m.to); return a && b && <i key={`${m.at}${m.from}${m.to}`} data-refused={m.refused} data-landed={m.way >= 1 || undefined} style={{ ...at(a, b, m.way), opacity: m.glow }} />; })}
    </div>
  );
}
