// Who worked with whom. The lead is in the middle, every line is messages that arrived, thicker for more of them, and a broken
// line is one that was turned away. With `live` the same drawing shows one moment: who has started, who is working, and the
// messages on their way.
import { useMemo, useRef, type CSSProperties, type KeyboardEvent } from 'react';
import { along, bend, places, type TeamAgent, type Link, type Sent } from './team';
import './team-map.css';

export interface Flight extends Sent { /** How far it has got: 0 to 1 on the way, 1 to 2 while it lands. */ k: number }
export interface Moment { started: ReadonlySet<string>; working: ReadonlySet<string>; flights: readonly Flight[]; recent: readonly Sent[] }
interface Props {
  agents: TeamAgent[]; links: Link[]; refused?: [string, string][]; label: string;
  selected?: string | null; onSelect?: (id: string) => void;
  /** Names beside the dots. Without them the map is small enough to sit next to something else. */
  names?: boolean; live?: Moment;
}

export default function TeamMap({ agents, links, refused = [], label, selected = null, onSelect, names = false, live }: Props) {
  const box = useRef<HTMLDivElement>(null), w = names ? 940 : 400, h = names ? 600 : 260;
  const spots = useMemo(() => places(agents, names ? .27 : .05), [agents, names]), most = Math.max(...links.map((l) => l[2]), 1);
  const near = useMemo(() => new Set(links.flatMap(([a, b]) => (a === selected ? [b] : b === selected ? [a] : []))), [links, selected]);
  const turn = (e: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!step) return;
    e.preventDefault(); const all = [...box.current!.querySelectorAll<HTMLButtonElement>('button')], i = all.indexOf(document.activeElement as HTMLButtonElement), next = all[(i + step + all.length) % all.length];
    next.focus(); onSelect?.(next.dataset.id!);
  };
  const line = (a: string, b: string) => bend(spots.get(a)!, spots.get(b)!, w, h), touches = (a: string, b: string) => selected !== null && (a === selected || b === selected);
  return (
    <div className="cs-map" ref={box} data-names={names || undefined} data-live={live ? '' : undefined} data-picked={selected ?? undefined} role="group" aria-label={label} onKeyDown={onSelect && turn} style={{ aspectRatio: `${w} / ${h}` }}>
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
        {links.map(([a, b, n]) => <path key={a + b} d={line(a, b)} data-on={touches(a, b) || undefined} style={{ '--w': live ? 1 : 1 + 4 * Math.sqrt(n / most) } as CSSProperties} />)}
        {!live && refused.map(([a, b]) => <path key={`x${a}${b}`} className="cs-map-refused" d={line(a, b)} data-on={touches(a, b) || undefined} />)}
        {live?.recent.map((m, i) => spots.has(m.from) && spots.has(m.to) && <path key={`r${i}`} className="cs-map-sent" d={line(m.from, m.to)} />)}
        {live?.flights.map((m, i) => {
          const a = spots.get(m.from), b = spots.get(m.to); if (!a || !b) return null;
          const [x, y] = along(a, b, w, h, Math.min(1, m.k));
          return <g key={i}><path className="cs-map-sent" d={line(m.from, m.to)} />{m.k < 1 ? <circle className="cs-map-dot" cx={x} cy={y} r="4.5" /> : <circle className="cs-map-ring" cx={x} cy={y} r={6 + 12 * (m.k - 1)} opacity={2 - m.k} />}</g>;
        })}
      </svg>
      {agents.map((agent, i) => {
        const at = spots.get(agent.id)!, on = agent.id === selected;
        const state = live ? (live.working.has(agent.id) ? 'working' : live.started.has(agent.id) ? 'waiting' : 'absent') : undefined;
        const props = { 'data-side': at.side, 'data-state': state, 'data-near': near.has(agent.id) || undefined, style: { left: `calc(50% + ${((at.x - .5) * 100).toFixed(2)}% * var(--spread, 1))`, top: `${(at.y * 100).toFixed(2)}%` } };
        const inside = <><i />{names && <span>{agent.name}</span>}</>;
        return onSelect
          ? <button key={agent.id} type="button" data-id={agent.id} aria-pressed={on} aria-label={names ? undefined : agent.name} title={names ? undefined : agent.name} tabIndex={on || (selected === null && !i) ? 0 : -1} onClick={() => onSelect(agent.id)} {...props}>{inside}</button>
          : <span key={agent.id} {...props}>{inside}</span>;
      })}
    </div>
  );
}
